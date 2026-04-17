/**
 * Entry point for the Manifest V3 service worker.
 *
 * Responsibilities:
 *   - Install the message router
 *   - Kick off a URL-only scan on tab navigation
 *   - Clean up per-tab state on tab close
 *
 * Keep startup cheap — service workers are reloaded frequently.
 */

import { clearLastResult, loadSettings } from './storage';
import { handleTabUpdate } from './scanner';
import { installMessageRouter } from './messaging';

installMessageRouter();

chrome.runtime.onInstalled.addListener(async () => {
  // Ensure defaults exist on first install / upgrade.
  await loadSettings();
  console.info('[SafeBrowse] installed/updated.');
});

chrome.runtime.onStartup?.addListener(() => {
  console.info('[SafeBrowse] browser startup.');
});

// Fast URL-only scan as soon as a tab's URL changes (SPA or full nav).
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!changeInfo.url && changeInfo.status !== 'loading') return;
  const url = changeInfo.url ?? tab.url;
  if (!url || !/^https?:/i.test(url)) return;

  const settings = await loadSettings();
  if (!settings.autoScan) return;

  await handleTabUpdate(tabId, url, tab.title ?? '');
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void clearLastResult(tabId);
});

// Allow the popup to ask for a scan of whatever tab is active.
chrome.action?.onClicked?.addListener(async (tab) => {
  if (!tab.id || !tab.url) return;
  await handleTabUpdate(tab.id, tab.url, tab.title ?? '');
});
