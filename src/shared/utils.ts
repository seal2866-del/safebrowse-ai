/**
 * Small pure utility helpers. No DOM / no chrome.* here so both content
 * scripts and service workers can use them safely.
 */

import { RISK_TIERS } from './constants';
import type { RiskLevel } from './types';

export function clamp(n: number, min = 0, max = 100): number {
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function scoreToRiskLevel(score: number): RiskLevel {
  const s = clamp(score);
  if (s >= RISK_TIERS.dangerous) return 'dangerous';
  if (s >= RISK_TIERS.suspicious) return 'suspicious';
  if (s >= RISK_TIERS.caution) return 'caution';
  return 'safe';
}

export function formatTimestamp(ts: number): string {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return String(ts);
  }
}

/** Extract eTLD+1-ish label naively (without a public-suffix list). */
export function getRegistrableDomain(hostname: string): string {
  if (!hostname) return '';
  if (isIpAddress(hostname)) return hostname;
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join('.');
}

export function isIpAddress(hostname: string): boolean {
  // IPv4
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname)) return true;
  // IPv6 bracketed
  if (/^\[[0-9a-fA-F:]+\]$/.test(hostname)) return true;
  // bare IPv6
  if (/^[0-9a-fA-F:]+$/.test(hostname) && hostname.includes(':')) return true;
  return false;
}

export function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, '');
}

/** Levenshtein distance for small strings — used for typosquat detection. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const m = a.length;
  const n = b.length;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

/** Is the input likely a punycode domain label (xn--...)? */
export function isPunycode(hostname: string): boolean {
  return hostname.split('.').some((p) => p.startsWith('xn--'));
}

/** Detect mixed-script labels (e.g. Cyrillic "а" mixed with Latin letters). */
export function hasMixedScript(hostname: string): boolean {
  const labels = hostname.split('.');
  for (const label of labels) {
    let hasLatin = false;
    let hasNonLatin = false;
    for (const ch of label) {
      const code = ch.codePointAt(0) ?? 0;
      if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) {
        hasLatin = true;
      } else if (code > 0x7f && /\p{L}/u.test(ch)) {
        hasNonLatin = true;
      }
      if (hasLatin && hasNonLatin) return true;
    }
  }
  return false;
}

/** Remove typical "www." prefix from hostnames for display. */
export function stripWww(hostname: string): string {
  return hostname.replace(/^www\./, '');
}

/** Deduplicate, preserving first-seen order. */
export function dedupe<T>(arr: T[]): T[] {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const v of arr) {
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

export function debounce<F extends (...args: any[]) => void>(fn: F, ms: number) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<F>) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

/** Safe JSON stringify that won't throw on circular refs. */
export function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return '[unserializable]';
  }
}

/** Truthy values extracted from arbitrary env-like lookups. */
export function isTruthyFlag(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
  return false;
}
