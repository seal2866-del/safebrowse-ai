/**
 * Background-side rule helpers. Kept separate from the content-script
 * analyser so the service worker can run URL-only scans even when no
 * content script is available (e.g. chrome:// pages, brand-new tabs).
 *
 * Future enhancement points:
 *   - Google Safe Browsing lookup
 *   - VirusTotal / PhishTank lookups
 *   - Remote rule fetch from a backend
 * All stubs below are disabled by default; production use must be gated on
 * explicit user consent and a backend relay (we never ship an API key here).
 */

import type { PageSignals, RiskSignal } from '@shared/types';

/**
 * Hook for future async reputation lookups. Currently returns no extra
 * signals; kept typed so callers can be written ahead of the integration.
 */
export async function externalReputationSignals(
  _url: string,
): Promise<RiskSignal[]> {
  // TODO: plug in Safe Browsing / VirusTotal / PhishTank via authenticated backend.
  return [];
}

/**
 * Upgrade an incoming content-script signal envelope to our authoritative shape,
 * dropping unknown fields. Prevents malformed messages from poisoning the engine.
 */
export function sanitizePageSignals(raw: any): PageSignals | null {
  if (!raw || typeof raw !== 'object') return null;

  const str = (v: any, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
  const bool = (v: any) => Boolean(v);
  const arr = (v: any, max = 50): string[] =>
    Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, max) : [];
  const webmailSignals = (v: any): PageSignals['webmailSignals'] => {
    if (!Array.isArray(v)) return undefined;
    const out: NonNullable<PageSignals['webmailSignals']> = [];
    for (const item of v.slice(0, 20)) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.id !== 'string' || typeof item.label !== 'string') continue;
      if (typeof item.weight !== 'number' || !Number.isFinite(item.weight)) continue;
      out.push({
        id: item.id.slice(0, 80),
        label: item.label.slice(0, 160),
        weight: Math.max(-50, Math.min(50, item.weight)),
        detail: typeof item.detail === 'string' ? item.detail.slice(0, 300) : undefined,
      });
    }
    return out.length ? out : undefined;
  };

  return {
    url: str(raw.url, 2048),
    title: str(raw.title, 512),
    metaDescription: str(raw.metaDescription, 1024),
    hasPasswordField: bool(raw.hasPasswordField),
    hasCreditCardField: bool(raw.hasCreditCardField),
    hasLoginForm: bool(raw.hasLoginForm),
    formCount: Number.isFinite(raw.formCount) ? Math.min(200, raw.formCount) : 0,
    iframeCount: Number.isFinite(raw.iframeCount) ? Math.min(200, raw.iframeCount) : 0,
    visibleText: str(raw.visibleText, 8000),
    suspiciousPhrases: arr(raw.suspiciousPhrases),
    brandImpersonations: arr(raw.brandImpersonations, 20),
    fullScreenOverlay: bool(raw.fullScreenOverlay),
    disablesRightClick: bool(raw.disablesRightClick),
    notificationPromptAbuse: bool(raw.notificationPromptAbuse),
    clipboardHooks: bool(raw.clipboardHooks),
    walletConnectPrompt: bool(raw.walletConnectPrompt),
    seedPhrasePrompt: bool(raw.seedPhrasePrompt),
    phoneNumbersInSupportContext: arr(raw.phoneNumbersInSupportContext, 10),
    giftCardLanguage: bool(raw.giftCardLanguage),
    isLikelyEmail: bool(raw.isLikelyEmail),
    downloadCtas: Number.isFinite(raw.downloadCtas) ? Math.min(100, raw.downloadCtas) : 0,
    webmailProvider: typeof raw.webmailProvider === 'string' ? raw.webmailProvider.slice(0, 40) : undefined,
    webmailSignals: webmailSignals(raw.webmailSignals),
  };
}
