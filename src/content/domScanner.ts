/**
 * Owns the lifecycle of scanning for the current page:
 *   - Runs an initial scan when the page goes idle
 *   - Re-scans on significant DOM mutations (debounced)
 *   - Re-scans on SPA URL changes
 *   - Sends results to the background service worker
 */

import type { PageSignals } from '@shared/types';
import { debounce } from '@shared/utils';
import { collectPageSignals } from './pageSignals';

const SCAN_DEBOUNCE_MS = 750;
const MIN_RESCAN_INTERVAL_MS = 2500;

let lastUrl = location.href;
let lastScanAt = 0;
let observer: MutationObserver | null = null;

async function runScan(reason: string): Promise<void> {
  const now = Date.now();
  if (now - lastScanAt < MIN_RESCAN_INTERVAL_MS) return;
  lastScanAt = now;
  let signals: PageSignals;
  try {
    signals = collectPageSignals();
  } catch (err) {
    console.warn('[SafeBrowse] page signal collection failed:', err);
    return;
  }
  try {
    await chrome.runtime.sendMessage({ action: 'pageSignalsReady', payload: signals });
  } catch (err) {
    // Likely "extension context invalidated" after an update. Safe to ignore.
    console.debug('[SafeBrowse] sendMessage failed:', (err as Error).message, '(reason:', reason, ')');
  }
}

const debouncedScan = debounce((reason: string) => void runScan(reason), SCAN_DEBOUNCE_MS);

export function startDomScanner(): void {
  // Initial scan after idle.
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(() => runScan('initial'), 200);
  } else {
    window.addEventListener('load', () => setTimeout(() => runScan('load'), 150), { once: true });
  }

  // Observe DOM mutations for SPAs and dynamic phishing kits that inject later.
  observer = new MutationObserver(() => debouncedScan('dom-change'));
  if (document.body) {
    observer.observe(document.body, { subtree: true, childList: true, characterData: false });
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      if (document.body && observer) {
        observer.observe(document.body, { subtree: true, childList: true });
      }
    }, { once: true });
  }

  // SPA URL changes.
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      debouncedScan('url-change');
    }
  }, 1000);

  // Patch history methods so we can react to pushState/replaceState.
  patchHistory();
  window.addEventListener('popstate', () => debouncedScan('popstate'));
  window.addEventListener('hashchange', () => debouncedScan('hashchange'));

  // Cheap instrumentation for notification prompt abuse detection.
  instrumentNotificationPrompt();
}

export function stopDomScanner(): void {
  observer?.disconnect();
  observer = null;
}

function patchHistory(): void {
  try {
    const originalPush = history.pushState;
    const originalReplace = history.replaceState;
    history.pushState = function (...args: Parameters<typeof originalPush>) {
      const ret = originalPush.apply(this, args);
      window.dispatchEvent(new Event('locationchange'));
      return ret;
    };
    history.replaceState = function (...args: Parameters<typeof originalReplace>) {
      const ret = originalReplace.apply(this, args);
      window.dispatchEvent(new Event('locationchange'));
      return ret;
    };
    window.addEventListener('locationchange', () => debouncedScan('history'));
  } catch {
    /* ignore — page CSP may forbid it */
  }
}

function instrumentNotificationPrompt(): void {
  try {
    if (typeof Notification === 'undefined') return;
    const original = Notification.requestPermission.bind(Notification);
    (Notification as any).requestPermission = function (...args: any[]) {
      (window as any).__sb_notificationPromptCount =
        ((window as any).__sb_notificationPromptCount ?? 0) + 1;
      return original(...args);
    };
  } catch {
    /* ignore */
  }
}
