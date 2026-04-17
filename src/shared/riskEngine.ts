/**
 * The risk engine combines URL analysis + page signals into a list of
 * {@link RiskSignal}s, produces an explainable numeric score, and returns a
 * {@link ScanResult} via {@link buildScanResult}.
 *
 * Every rule contributes a labelled weight so the UI can show "why".
 */

import { RISK_TIERS } from './constants';
import { explainScanResult } from './explanation';
import type {
  PageSignals,
  RiskSignal,
  ScanResult,
  UrlAnalysis,
  UserSettings,
} from './types';
import { analyzeUrl, isDomainTrusted } from './urlAnalysis';
import { clamp, scoreToRiskLevel } from './utils';

export interface ScoreBundle {
  score: number;
  signals: RiskSignal[];
}

export interface BuildScanResultOptions {
  urlAnalysis?: UrlAnalysis;
  pageSignals?: PageSignals;
  settings: UserSettings;
}

/* ----------------------------- URL rules -------------------------------- */

export function scoreUrl(analysis: UrlAnalysis, aggressive: boolean): RiskSignal[] {
  const signals: RiskSignal[] = [];

  if (analysis.protocol && analysis.protocol !== 'https' && analysis.protocol !== 'chrome-extension') {
    signals.push({
      id: 'url.insecure_protocol',
      category: 'url',
      label: `Uses insecure protocol (${analysis.protocol})`,
      weight: 10,
      detail: 'Legitimate login and banking sites use HTTPS.',
    });
  }
  if (analysis.isIp) {
    signals.push({
      id: 'url.ip_host',
      category: 'url',
      label: 'Uses a raw IP address instead of a domain name',
      weight: 20,
    });
  }
  if (analysis.isPunycode) {
    signals.push({
      id: 'url.punycode',
      category: 'url',
      label: 'Uses punycode ("xn--") — may impersonate a real brand',
      weight: 18,
    });
  }
  if (analysis.mixedScript) {
    signals.push({
      id: 'url.mixed_script',
      category: 'url',
      label: 'Mixes Latin and non-Latin characters in the domain',
      weight: 18,
    });
  }
  if (analysis.suspiciousTld) {
    signals.push({
      id: 'url.suspicious_tld',
      category: 'url',
      label: `Uses a high-abuse TLD (.${analysis.tld})`,
      weight: 10,
    });
  }
  if (analysis.subdomainCount >= 3) {
    signals.push({
      id: 'url.many_subdomains',
      category: 'url',
      label: `Unusual number of subdomains (${analysis.subdomainCount})`,
      weight: 6,
    });
  }
  if (analysis.hyphenCount >= 3) {
    signals.push({
      id: 'url.many_hyphens',
      category: 'url',
      label: `Domain contains many hyphens (${analysis.hyphenCount})`,
      weight: 4,
    });
  }
  if (analysis.domainLength >= 40) {
    signals.push({
      id: 'url.long_domain',
      category: 'url',
      label: 'Domain name is unusually long',
      weight: 4,
    });
  }
  if (analysis.containsBrandKeyword) {
    signals.push({
      id: 'impersonation.brand_keyword',
      category: 'impersonation',
      label: `Domain contains brand keyword "${analysis.containsBrandKeyword}" but is not an official site`,
      weight: 14,
    });
  }
  if (analysis.typosquatCandidate) {
    signals.push({
      id: 'impersonation.typosquat',
      category: 'impersonation',
      label: `Possible typosquat: ${analysis.typosquatCandidate}`,
      weight: 20,
    });
  }

  if (aggressive) {
    // Aggressive mode: slightly penalise new-ish looking hostnames (numbers + hyphens).
    if (/\d/.test(analysis.hostname) && analysis.hostname.includes('-')) {
      signals.push({
        id: 'url.aggressive_pattern',
        category: 'url',
        label: 'Domain pattern looks auto-generated (digits + hyphens)',
        weight: 4,
      });
    }
  }

  return signals;
}

/* ------------------------- Page content rules --------------------------- */

export function scorePage(signals: PageSignals): RiskSignal[] {
  const out: RiskSignal[] = [];

  // Suspicious phrases (already matched in content script).
  for (const phrase of signals.suspiciousPhrases) {
    out.push({
      id: `content.phrase.${toSlug(phrase)}`,
      category: 'social_engineering',
      label: `Detected suspicious phrase: "${phrase}"`,
      weight: 6,
    });
  }

  if (signals.brandImpersonations.length > 0) {
    out.push({
      id: 'content.brand_impersonation',
      category: 'impersonation',
      label: `Page text imitates ${signals.brandImpersonations.join(', ')}`,
      weight: 8,
    });
  }

  if (signals.hasPasswordField) {
    out.push({
      id: 'content.password_field',
      category: 'credential',
      label: 'Page contains a password input',
      weight: 10,
      detail: 'Password fields on unfamiliar pages are a classic phishing signal.',
    });
  }
  if (signals.hasCreditCardField) {
    out.push({
      id: 'content.credit_card_field',
      category: 'credential',
      label: 'Page contains credit card–style inputs',
      weight: 12,
    });
  }
  if (signals.hasLoginForm && signals.formCount > 0 && signals.iframeCount > 0) {
    out.push({
      id: 'content.iframe_login',
      category: 'credential',
      label: 'Login form lives next to third-party iframes',
      weight: 6,
    });
  }
  if (signals.giftCardLanguage) {
    out.push({
      id: 'content.gift_card',
      category: 'social_engineering',
      label: 'Requests payment in gift cards',
      weight: 20,
    });
  }
  if (signals.walletConnectPrompt) {
    out.push({
      id: 'content.wallet_connect',
      category: 'crypto',
      label: 'Asks you to connect a crypto wallet',
      weight: 14,
    });
  }
  if (signals.seedPhrasePrompt) {
    out.push({
      id: 'content.seed_phrase',
      category: 'crypto',
      label: 'Asks for a wallet seed or recovery phrase',
      weight: 30,
    });
  }
  if (signals.phoneNumbersInSupportContext.length > 0) {
    out.push({
      id: 'content.fake_support',
      category: 'social_engineering',
      label: 'Shows a phone number next to "support" / "call now" language',
      weight: 14,
    });
  }
  if (signals.fullScreenOverlay) {
    out.push({
      id: 'content.fullscreen_overlay',
      category: 'visual_trap',
      label: 'Full-screen overlay traps the browser window',
      weight: 14,
    });
  }
  if (signals.disablesRightClick) {
    out.push({
      id: 'content.right_click_disabled',
      category: 'visual_trap',
      label: 'Page disables right-click or other shortcuts',
      weight: 4,
    });
  }
  if (signals.notificationPromptAbuse) {
    out.push({
      id: 'content.notification_abuse',
      category: 'visual_trap',
      label: 'Page aggressively asks for browser notification permission',
      weight: 4,
    });
  }
  if (signals.clipboardHooks) {
    out.push({
      id: 'content.clipboard_hook',
      category: 'visual_trap',
      label: 'Page hooks into the clipboard',
      weight: 6,
    });
  }
  if (signals.downloadCtas >= 2) {
    out.push({
      id: 'content.download_spam',
      category: 'download',
      label: `Multiple "download" prompts on one page (${signals.downloadCtas})`,
      weight: 6,
    });
  }

  // Email-specific heuristics (Gmail / Outlook Web style body detection).
  if (signals.isLikelyEmail && signals.suspiciousPhrases.length >= 2) {
    out.push({
      id: 'email.multi_phrase',
      category: 'email',
      label: 'Email body contains multiple scam signals',
      weight: 6,
    });
  }

  // Webmail-specific signals (webmailDetectors.ts on the content side).
  if (signals.webmailSignals?.length) {
    for (const w of signals.webmailSignals) {
      out.push({
        id: `webmail.${w.id}`,
        category: 'email',
        label: w.label,
        weight: w.weight,
        detail: w.detail ?? (signals.webmailProvider ? `Detected in ${signals.webmailProvider}` : undefined),
      });
    }
  }

  return out;
}

/* -------------------------- Combination engine -------------------------- */

export function combineSignals(signals: RiskSignal[]): ScoreBundle {
  // Group weights by category with soft caps so one category can't dominate.
  const caps: Record<RiskSignal['category'], number> = {
    url: 50,
    impersonation: 45,
    credential: 30,
    social_engineering: 40,
    visual_trap: 25,
    email: 20,
    download: 15,
    crypto: 45,
    trust: 0,
  };

  const totalByCategory: Record<string, number> = {};
  for (const s of signals) {
    totalByCategory[s.category] = (totalByCategory[s.category] ?? 0) + s.weight;
  }
  let score = 0;
  for (const [cat, total] of Object.entries(totalByCategory)) {
    const cap = caps[cat as RiskSignal['category']] ?? 30;
    score += Math.max(-10, Math.min(cap, total));
  }

  // Combo multipliers: credential harvesting + impersonation is especially bad.
  const hasCred = signals.some((s) => s.category === 'credential');
  const hasImp = signals.some((s) => s.category === 'impersonation');
  const hasUrgency = signals.some((s) => s.id.startsWith('content.phrase.'));
  if (hasCred && hasImp) score += 15;
  if (hasCred && hasUrgency) score += 8;
  if (signals.some((s) => s.id === 'content.seed_phrase') && hasImp) score += 20;

  return { score: clamp(score), signals };
}

/* ----------------------------- Orchestrator ----------------------------- */

export function buildScanResult(
  url: string,
  title: string,
  opts: BuildScanResultOptions,
): ScanResult {
  const { settings } = opts;
  const urlAnalysis = opts.urlAnalysis ?? analyzeUrl(url);
  const signals: RiskSignal[] = [];

  // 1) URL-only signals.
  signals.push(...scoreUrl(urlAnalysis, settings.aggressiveMode));

  // 2) Page signals if provided.
  if (opts.pageSignals) {
    signals.push(...scorePage(opts.pageSignals));
  }

  // 3) Trust offset: explicit trusted domain.
  const trusted = isDomainTrusted(urlAnalysis.hostname, settings.trustedDomains);
  if (trusted) {
    signals.push({
      id: 'trust.user_trusted',
      category: 'trust',
      label: 'You marked this domain as trusted',
      weight: -200, // effectively zeros out risk
    });
  }

  const { score } = combineSignals(signals);
  const riskLevel = trusted ? 'safe' : scoreToRiskLevel(score);
  const reasons = signals
    .filter((s) => s.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6)
    .map((s) => s.label);

  const { shortExplanation, detailedExplanation } = explainScanResult({
    riskLevel,
    signals,
    urlAnalysis,
    seniorMode: settings.seniorMode,
  });

  return {
    url,
    title,
    score,
    riskLevel,
    reasons,
    shortExplanation,
    detailedExplanation,
    timestamp: Date.now(),
    signals,
    trusted,
  };
}

/* ------------------------------ helpers --------------------------------- */

function toSlug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export { RISK_TIERS };
