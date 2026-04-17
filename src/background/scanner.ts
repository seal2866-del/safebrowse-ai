/**
 * Orchestrates scans per-tab. Responsibilities:
 *   - Keep a small in-memory cache of "scan in progress" per tab to dedupe work
 *   - Merge URL-only scans (done at navigation) with content-script signal scans
 *   - Persist results to history + per-tab "last result" storage
 *   - Ask the content script to display the warning overlay when appropriate
 */

import type { PageSignals, ScanResult, UserSettings } from '@shared/types';
import { isDomainTrusted } from '@shared/urlAnalysis';
import { loadSettings, pushHistory, setLastResult, isIgnoredOnce } from './storage';
import { runScoring } from './scoring';
import { sanitizePageSignals } from './rules';

interface PendingScan {
  startedAt: number;
  url: string;
}
const pending = new Map<number, PendingScan>();

export async function scanUrlOnly(tabId: number, url: string, title = ''): Promise<ScanResult> {
  const settings = await loadSettings();
  const result = runScoring({ url, title, settings });
  pending.set(tabId, { startedAt: Date.now(), url });

  await setLastResult(tabId, result);
  await pushHistory(result);
  await maybeShowWarning(tabId, result, settings);
  return result;
}

export async function scanWithPageSignals(
  tabId: number,
  rawSignals: unknown,
): Promise<ScanResult | null> {
  const page = sanitizePageSignals(rawSignals);
  if (!page) return null;

  const settings = await loadSettings();
  const result = runScoring({ url: page.url, title: page.title, pageSignals: page, settings });

  // If trusted, downgrade silently.
  try {
    if (isDomainTrusted(new URL(page.url).hostname, settings.trustedDomains)) {
      result.trusted = true;
    }
  } catch {
    /* malformed URL — fall through */
  }

  await setLastResult(tabId, result);
  await pushHistory(result);
  await maybeShowWarning(tabId, result, settings);
  pending.delete(tabId);
  return result;
}

async function maybeShowWarning(
  tabId: number,
  result: ScanResult,
  settings: UserSettings,
): Promise<void> {
  if (!settings.showWarnings) return;
  if (result.trusted) return;
  if (result.riskLevel === 'safe' || result.riskLevel === 'caution') return;
  if (await isIgnoredOnce(result.url)) return;

  try {
    await chrome.tabs.sendMessage(tabId, {
      action: 'showOverlay',
      payload: result,
    });
  } catch (err) {
    // Tab might not have our content script injected (chrome://, Web Store, etc.)
    // That's fine — the popup will still render the warning.
    console.debug('[SafeBrowse] showOverlay sendMessage skipped:', (err as Error).message);
  }
}

/**
 * Utility for SPA-style URL changes: we rescan URL-only first (fast), and the
 * content script's MutationObserver will follow up with full page signals.
 */
export async function handleTabUpdate(tabId: number, url?: string, title?: string): Promise<void> {
  if (!url) return;
  if (!/^https?:/i.test(url)) return;
  try {
    await scanUrlOnly(tabId, url, title ?? '');
  } catch (err) {
    console.warn('[SafeBrowse] handleTabUpdate failed:', err);
  }
}
