/**
 * Central message router for the background service worker.
 * Handles requests from content scripts, the popup, and the options page.
 */

import type {
  ExtensionMessage,
  MessageResponse,
  ScanResult,
  UserSettings,
  HistoryEntry,
} from '@shared/types';
import {
  addTrustedDomain,
  clearHistory,
  getLastResult,
  loadHistory,
  loadSettings,
  removeTrustedDomain,
  saveSettings,
  setIgnoreOnce,
} from './storage';
import { scanUrlOnly, scanWithPageSignals } from './scanner';

export function installMessageRouter(): void {
  chrome.runtime.onMessage.addListener((raw, sender, sendResponse) => {
    const msg = raw as ExtensionMessage;
    if (!msg || !msg.action) {
      sendResponse({ ok: false, error: 'Missing action' } satisfies MessageResponse);
      return false;
    }

    // Kick off the async work and respond when ready.
    handle(msg, sender)
      .then((data) => sendResponse({ ok: true, data } satisfies MessageResponse))
      .catch((err: unknown) => {
        const error = err instanceof Error ? err.message : String(err);
        console.warn('[SafeBrowse] message handler error:', msg.action, error);
        sendResponse({ ok: false, error } satisfies MessageResponse);
      });

    // Return true to indicate we'll call sendResponse asynchronously.
    return true;
  });
}

async function handle(msg: ExtensionMessage, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (msg.action) {
    case 'scanCurrentPage': {
      const tabId = msg.tabId ?? sender.tab?.id ?? (await activeTabId());
      if (!tabId) throw new Error('No active tab');
      const tab = await chrome.tabs.get(tabId);
      const url = tab.url ?? tab.pendingUrl ?? '';
      if (!url) throw new Error('Tab has no URL');
      const urlResult = await scanUrlOnly(tabId, url, tab.title ?? '');
      // Optionally, request page signals proactively from the content script.
      try {
        await chrome.tabs.sendMessage(tabId, { action: 'scanCurrentPage', payload: { force: true } });
      } catch {
        /* ignore — content script might not be injected */
      }
      return urlResult satisfies ScanResult;
    }

    case 'getCurrentScanResult': {
      const tabId = msg.tabId ?? sender.tab?.id ?? (await activeTabId());
      if (!tabId) throw new Error('No active tab');
      const cached = await getLastResult(tabId);
      if (cached) return cached satisfies ScanResult;
      const tab = await chrome.tabs.get(tabId);
      return (await scanUrlOnly(tabId, tab.url ?? '', tab.title ?? '')) satisfies ScanResult;
    }

    case 'pageSignalsReady': {
      const tabId = sender.tab?.id ?? msg.tabId;
      if (!tabId) throw new Error('pageSignalsReady without tab');
      return await scanWithPageSignals(tabId, msg.payload);
    }

    case 'saveTrustedDomain': {
      const domain = msg.payload?.domain;
      if (!domain) throw new Error('saveTrustedDomain requires a domain');
      return (await addTrustedDomain(domain)) satisfies UserSettings;
    }

    case 'removeTrustedDomain': {
      const domain = msg.payload?.domain;
      if (!domain) throw new Error('removeTrustedDomain requires a domain');
      return (await removeTrustedDomain(domain)) satisfies UserSettings;
    }

    case 'ignoreWarningOnce': {
      const url = msg.payload?.url;
      if (!url) throw new Error('ignoreWarningOnce requires a url');
      await setIgnoreOnce(url);
      return { url };
    }

    case 'getHistory':
      return (await loadHistory()) satisfies HistoryEntry[];

    case 'clearHistory':
      await clearHistory();
      return { cleared: true };

    case 'getSettings':
      return (await loadSettings()) satisfies UserSettings;

    case 'updateSettings':
      return (await saveSettings(msg.payload ?? {})) satisfies UserSettings;

    default:
      throw new Error(`Unknown action: ${(msg as any).action}`);
  }
}

async function activeTabId(): Promise<number | undefined> {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs[0]?.id);
    });
  });
}
