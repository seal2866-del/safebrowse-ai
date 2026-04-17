/**
 * Thin wrapper over chrome.storage.local with typed helpers and
 * graceful fallbacks for non-extension contexts (used during tests).
 */

import { DEFAULT_SETTINGS, HISTORY_LIMIT, STORAGE_KEYS } from '@shared/constants';
import type { HistoryEntry, ScanResult, UserSettings } from '@shared/types';
import { dedupe, normalizeHostname } from '@shared/utils';

type StorageArea = chrome.storage.LocalStorageArea;

function area(): StorageArea | null {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    return chrome.storage.local;
  }
  return null;
}

async function get<T>(key: string, fallback: T): Promise<T> {
  const a = area();
  if (!a) return fallback;
  return new Promise((resolve) => {
    a.get([key], (items) => {
      if (chrome.runtime.lastError) {
        console.warn('[SafeBrowse] storage.get error:', chrome.runtime.lastError.message);
        resolve(fallback);
        return;
      }
      const v = items?.[key];
      resolve((v === undefined ? fallback : (v as T)) as T);
    });
  });
}

async function set(key: string, value: unknown): Promise<void> {
  const a = area();
  if (!a) return;
  return new Promise((resolve) => {
    a.set({ [key]: value }, () => {
      if (chrome.runtime.lastError) {
        console.warn('[SafeBrowse] storage.set error:', chrome.runtime.lastError.message);
      }
      resolve();
    });
  });
}

/* ------------------------------ Settings -------------------------------- */

export async function loadSettings(): Promise<UserSettings> {
  const stored = await get<Partial<UserSettings>>(STORAGE_KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...stored, trustedDomains: dedupe([...(stored.trustedDomains ?? [])]) };
}

export async function saveSettings(partial: Partial<UserSettings>): Promise<UserSettings> {
  const current = await loadSettings();
  const merged: UserSettings = {
    ...current,
    ...partial,
    trustedDomains: dedupe([
      ...(partial.trustedDomains ?? current.trustedDomains).map((d) => normalizeHostname(d)),
    ]).filter(Boolean),
  };
  await set(STORAGE_KEYS.settings, merged);
  return merged;
}

export async function addTrustedDomain(domain: string): Promise<UserSettings> {
  const current = await loadSettings();
  const next = dedupe([...current.trustedDomains, normalizeHostname(domain)]).filter(Boolean);
  return saveSettings({ trustedDomains: next });
}

export async function removeTrustedDomain(domain: string): Promise<UserSettings> {
  const current = await loadSettings();
  const d = normalizeHostname(domain);
  const next = current.trustedDomains.filter((v) => normalizeHostname(v) !== d);
  return saveSettings({ trustedDomains: next });
}

/* ------------------------------- History -------------------------------- */

export async function loadHistory(): Promise<HistoryEntry[]> {
  return get<HistoryEntry[]>(STORAGE_KEYS.history, []);
}

export async function pushHistory(entry: ScanResult): Promise<void> {
  const prev = await loadHistory();
  // Dedupe by URL in the last 10 minutes — don't spam the history list.
  const cutoff = Date.now() - 10 * 60 * 1000;
  const pruned = prev.filter((e) => !(e.url === entry.url && e.timestamp > cutoff));
  pruned.unshift({ ...entry });
  const truncated = pruned.slice(0, HISTORY_LIMIT);
  await set(STORAGE_KEYS.history, truncated);
}

export async function clearHistory(): Promise<void> {
  await set(STORAGE_KEYS.history, []);
}

/* ---------------------------- Ignore-once cache ------------------------- */

export async function getIgnoreOnce(): Promise<Record<string, number>> {
  return get<Record<string, number>>(STORAGE_KEYS.ignoreOnce, {});
}

export async function setIgnoreOnce(url: string): Promise<void> {
  const current = await getIgnoreOnce();
  current[url] = Date.now();
  // Keep only entries newer than 1 hour.
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [k, v] of Object.entries(current)) {
    if (v < cutoff) delete current[k];
  }
  await set(STORAGE_KEYS.ignoreOnce, current);
}

export async function isIgnoredOnce(url: string): Promise<boolean> {
  const cache = await getIgnoreOnce();
  const ts = cache[url];
  if (!ts) return false;
  return Date.now() - ts < 60 * 60 * 1000;
}

/* ------------------------- Last-scan per tab ---------------------------- */

interface LastResultMap {
  [tabId: string]: ScanResult;
}

export async function setLastResult(tabId: number, result: ScanResult): Promise<void> {
  const map = await get<LastResultMap>(STORAGE_KEYS.lastResults, {});
  map[String(tabId)] = result;
  await set(STORAGE_KEYS.lastResults, map);
}

export async function getLastResult(tabId: number): Promise<ScanResult | null> {
  const map = await get<LastResultMap>(STORAGE_KEYS.lastResults, {});
  return map[String(tabId)] ?? null;
}

export async function clearLastResult(tabId: number): Promise<void> {
  const map = await get<LastResultMap>(STORAGE_KEYS.lastResults, {});
  delete map[String(tabId)];
  await set(STORAGE_KEYS.lastResults, map);
}
