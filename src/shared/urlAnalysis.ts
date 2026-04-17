/**
 * URL heuristics: static analysis of a URL string to produce a
 * {@link UrlAnalysis} snapshot. Pure functions only — safe in any context.
 */

import { BRAND_KEYWORDS, SUSPICIOUS_TLDS, TYPOSQUAT_VARIANTS } from './constants';
import {
  hasMixedScript,
  isIpAddress,
  isPunycode,
  levenshtein,
  normalizeHostname,
  stripWww,
} from './utils';
import type { UrlAnalysis } from './types';

/** Parse a URL, tolerating bad input. Returns null on failure. */
export function safeParseUrl(href: string): URL | null {
  try {
    return new URL(href);
  } catch {
    return null;
  }
}

export function analyzeUrl(href: string): UrlAnalysis {
  const url = safeParseUrl(href);
  if (!url) {
    return emptyAnalysis(href);
  }

  const hostname = normalizeHostname(url.hostname);
  const bare = stripWww(hostname);
  const labels = bare.split('.').filter(Boolean);
  const tld = labels.length > 1 ? labels[labels.length - 1]! : '';
  const subdomainCount = Math.max(0, labels.length - 2);

  const brand = detectBrandKeyword(bare);
  const typosquatCandidate = detectTyposquat(bare);

  return {
    href,
    hostname,
    protocol: url.protocol.replace(':', ''),
    tld,
    isIp: isIpAddress(hostname),
    isPunycode: isPunycode(hostname),
    subdomainCount,
    containsBrandKeyword: brand,
    suspiciousTld: tld !== '' && SUSPICIOUS_TLDS.has(tld),
    mixedScript: hasMixedScript(hostname),
    typosquatCandidate,
    hyphenCount: (bare.match(/-/g) || []).length,
    domainLength: bare.length,
  };
}

function emptyAnalysis(href: string): UrlAnalysis {
  return {
    href,
    hostname: '',
    protocol: '',
    tld: '',
    isIp: false,
    isPunycode: false,
    subdomainCount: 0,
    containsBrandKeyword: null,
    suspiciousTld: false,
    mixedScript: false,
    typosquatCandidate: null,
    hyphenCount: 0,
    domainLength: 0,
  };
}

/**
 * Return the brand keyword (if any) present as a substring of the
 * registrable portion of the hostname.
 */
export function detectBrandKeyword(hostname: string): string | null {
  const bare = stripWww(hostname).toLowerCase();
  for (const brand of BRAND_KEYWORDS) {
    if (bare.includes(brand)) {
      // If the brand is a label, return it — but ignore legitimate exact hosts.
      const labels = bare.split('.');
      const rootTwo = labels.slice(-2).join('.');
      if (rootTwo === `${brand}.com` || rootTwo === `${brand}.net` || rootTwo === `${brand}.org`) {
        return null;
      }
      return brand;
    }
  }
  return null;
}

/**
 * Typosquat detector. Checks a registry of known variants and, if
 * aggressive mode callers wish, can be extended to use levenshtein distance.
 */
export function detectTyposquat(hostname: string): string | null {
  const bare = stripWww(hostname).toLowerCase();
  const labels = bare.split('.');

  // 1) Known variants lookup (cheap + precise).
  for (const label of labels) {
    if (label in TYPOSQUAT_VARIANTS) {
      return `${label} → ${TYPOSQUAT_VARIANTS[label]}`;
    }
  }

  // 2) Levenshtein fuzzy match against brand keywords for the registrable
  //    label only. We compare brand letters vs the left-most significant label.
  const candidate = labels.length >= 2 ? labels[labels.length - 2]! : labels[0] ?? '';
  if (candidate.length >= 4) {
    for (const brand of BRAND_KEYWORDS) {
      if (candidate === brand) continue;
      const d = levenshtein(candidate, brand);
      // Small distance + similar length → likely typosquat.
      if (d > 0 && d <= Math.max(1, Math.floor(brand.length / 6)) && Math.abs(candidate.length - brand.length) <= 2) {
        return `${candidate} ≈ ${brand}`;
      }
    }
  }
  return null;
}

/** Return true if the given domain (or any suffix) is trusted. */
export function isDomainTrusted(hostname: string, trusted: string[]): boolean {
  const h = normalizeHostname(hostname);
  return trusted.some((t) => {
    const n = normalizeHostname(t);
    return h === n || h.endsWith(`.${n}`);
  });
}
