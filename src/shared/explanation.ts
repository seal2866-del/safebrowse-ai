/**
 * Explanation engine: translates raw {@link RiskSignal}s into plain-English
 * explanations and recommended actions, with a dedicated "Senior Mode" voice.
 *
 * This is intentionally local-only; the shape is designed so that a remote
 * LLM-based explainer can be swapped in later without changing callers.
 */

import { SENIOR_MODE_COPY } from './constants';
import type { RiskLevel, RiskSignal, UrlAnalysis } from './types';

export interface ExplainInput {
  riskLevel: RiskLevel;
  signals: RiskSignal[];
  urlAnalysis: UrlAnalysis;
  seniorMode: boolean;
}

export interface ExplainOutput {
  shortExplanation: string;
  detailedExplanation: string;
  recommendedAction: string;
}

export function explainScanResult(input: ExplainInput): ExplainOutput {
  const { riskLevel, signals, urlAnalysis, seniorMode } = input;

  if (signals.some((s) => s.id === 'trust.user_trusted')) {
    return {
      shortExplanation: 'You have trusted this site. SafeBrowse AI will not warn you here.',
      detailedExplanation:
        'This domain is in your trusted list. You can remove it from the settings page at any time.',
      recommendedAction: 'No action needed.',
    };
  }

  if (riskLevel === 'safe') {
    return {
      shortExplanation: seniorMode
        ? 'No warning signs were found on this page.'
        : 'No major risk signals detected on this page.',
      detailedExplanation: seniorMode
        ? 'We did not find common scam or phishing signs. Still, be careful when entering passwords or payment information.'
        : 'Automated heuristics did not match known scam, phishing, or impersonation patterns. This is not a guarantee — always double-check before entering sensitive information.',
      recommendedAction: 'Proceed with normal caution.',
    };
  }

  const topReasons = signals
    .filter((s) => s.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4)
    .map((s) => s.label);

  if (seniorMode) {
    const seniorShort =
      riskLevel === 'dangerous' ? SENIOR_MODE_COPY.dangerous : SENIOR_MODE_COPY.suspicious;
    const detailed = buildSeniorDetailed(signals, urlAnalysis);
    return {
      shortExplanation: seniorShort,
      detailedExplanation: detailed,
      recommendedAction: SENIOR_MODE_COPY.recommended,
    };
  }

  const short = buildShort(riskLevel, urlAnalysis, topReasons);
  const detailed = buildDetailed(signals, urlAnalysis, riskLevel);
  const action = buildAction(riskLevel);

  return {
    shortExplanation: short,
    detailedExplanation: detailed,
    recommendedAction: action,
  };
}

function buildShort(risk: RiskLevel, u: UrlAnalysis, reasons: string[]): string {
  const host = u.hostname || 'This page';
  const header =
    risk === 'dangerous'
      ? `${host} shows several strong signals of a scam or phishing page.`
      : risk === 'suspicious'
      ? `${host} shows signs commonly used in phishing or scam pages.`
      : `${host} has a few minor warning signs worth reviewing.`;
  if (!reasons.length) return header;
  return `${header} Top signals: ${reasons.slice(0, 2).join('; ')}.`;
}

function buildDetailed(
  signals: RiskSignal[],
  u: UrlAnalysis,
  risk: RiskLevel,
): string {
  const parts: string[] = [];

  if (u.typosquatCandidate) {
    parts.push(`The domain "${u.hostname}" looks like a typosquat (${u.typosquatCandidate}).`);
  } else if (u.containsBrandKeyword) {
    parts.push(
      `The domain "${u.hostname}" contains the brand keyword "${u.containsBrandKeyword}" but is not an official site for that brand.`,
    );
  }
  if (u.isPunycode) parts.push('The domain uses punycode, which attackers use to mimic real brands.');
  if (u.mixedScript) parts.push('The domain mixes Latin and non-Latin characters — a common impersonation trick.');
  if (u.isIp) parts.push('The site uses a raw IP address instead of a domain name.');
  if (u.suspiciousTld) parts.push(`The top-level domain ".${u.tld}" is frequently abused by scammers.`);

  const byCategory = new Map<string, string[]>();
  for (const s of signals.filter((x) => x.weight > 0)) {
    const arr = byCategory.get(s.category) ?? [];
    arr.push(s.label);
    byCategory.set(s.category, arr);
  }

  for (const [cat, items] of byCategory) {
    if (cat === 'url' || cat === 'impersonation') continue;
    parts.push(`${humanCategory(cat)}: ${items.slice(0, 3).join('; ')}.`);
  }

  if (risk === 'dangerous') {
    parts.push(
      'The combination of these signals is commonly seen in phishing kits and scam pages. Treat this site as hostile.',
    );
  } else if (risk === 'suspicious') {
    parts.push(
      'Any one of these on its own might be harmless, but together they are a pattern worth being cautious about.',
    );
  }

  return parts.join(' ');
}

function buildSeniorDetailed(signals: RiskSignal[], u: UrlAnalysis): string {
  const lines: string[] = [];
  if (u.typosquatCandidate || u.containsBrandKeyword) {
    lines.push('The website address does not match the real company it looks like.');
  }
  if (signals.some((s) => s.category === 'credential')) {
    lines.push('The page is asking for your password or payment details.');
  }
  if (signals.some((s) => s.id === 'content.gift_card')) {
    lines.push('The page is asking for gift cards. Real companies never ask for gift cards.');
  }
  if (signals.some((s) => s.id === 'content.fake_support')) {
    lines.push('The page shows a phone number for "support". Do not call it.');
  }
  if (signals.some((s) => s.id.includes('virus') || s.id.includes('browser_lock') || s.id === 'content.fullscreen_overlay')) {
    lines.push('The page is trying to scare you into clicking or calling.');
  }
  if (!lines.length) {
    lines.push('Several small signs suggest this page is not safe.');
  }
  return lines.join(' ');
}

function buildAction(risk: RiskLevel): string {
  switch (risk) {
    case 'dangerous':
      return 'Do not enter any information. Close this tab or use "Go back".';
    case 'suspicious':
      return 'Review carefully. Avoid entering passwords or payment details unless you fully trust this page.';
    case 'caution':
      return 'Proceed with extra caution. Double-check the domain matches the real service.';
    default:
      return 'No action needed.';
  }
}

function humanCategory(cat: string): string {
  switch (cat) {
    case 'credential':
      return 'Credential-harvesting signals';
    case 'social_engineering':
      return 'Social-engineering language';
    case 'visual_trap':
      return 'Visual / browser traps';
    case 'email':
      return 'Email-specific signals';
    case 'crypto':
      return 'Crypto-scam signals';
    case 'download':
      return 'Download-bait signals';
    default:
      return cat;
  }
}
