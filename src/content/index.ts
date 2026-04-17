/**
 * Content script entry. Boots the DOM scanner and routes messages from the
 * background/popup to the overlay renderer.
 *
 * Only loaded on http(s) pages per the manifest.
 */

import type { ExtensionMessage, ScanResult, UserSettings } from '@shared/types';
import { renderOverlay, removeOverlay } from './overlay';
import { renderInterstitial, removeInterstitial } from './interstitial';
import { startDomScanner } from './domScanner';
import { collectPageSignals } from './pageSignals';

// Guard against double injection (Chrome sometimes reinjects on reload).
declare global {
  interface Window {
    __safebrowse_ai_injected?: boolean;
  }
}
if (!window.__safebrowse_ai_injected) {
  window.__safebrowse_ai_injected = true;
  boot();
}

async function boot(): Promise<void> {
  try {
    startDomScanner();
  } catch (err) {
    console.warn('[SafeBrowse] scanner boot failed:', err);
  }

  chrome.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
    const msg = raw as ExtensionMessage;
    if (!msg || !msg.action) {
      sendResponse({ ok: false, error: 'Missing action' });
      return false;
    }

    void handle(msg)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: (err as Error).message }));
    return true;
  });
}

async function handle(msg: ExtensionMessage): Promise<unknown> {
  switch (msg.action) {
    case 'showOverlay': {
      const result = msg.payload as ScanResult;
      const settings = await fetchSettings();
      if (!settings.showWarnings) return { skipped: true };
      if (settings.blockDangerous && result.riskLevel === 'dangerous') {
        renderInterstitial(result, { seniorMode: settings.seniorMode });
      } else {
        renderOverlay(result, settings.seniorMode);
      }
      return { rendered: true };
    }
    case 'dismissOverlay': {
      removeOverlay();
      removeInterstitial();
      return { dismissed: true };
    }
    case 'scanCurrentPage': {
      // Triggered by popup "Rescan" — collect fresh signals synchronously.
      const signals = collectPageSignals();
      return await chrome.runtime.sendMessage({ action: 'pageSignalsReady', payload: signals });
    }
    default:
      return { ignored: true };
  }
}

async function fetchSettings(): Promise<UserSettings> {
  try {
    const resp = await chrome.runtime.sendMessage({ action: 'getSettings' });
    if (resp?.ok) return resp.data as UserSettings;
  } catch {
    /* ignore */
  }
  return {
    autoScan: true,
    showWarnings: true,
    blockDangerous: true,
    seniorMode: false,
    aggressiveMode: false,
    trustedDomains: [],
  };
}
