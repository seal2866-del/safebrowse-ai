/**
 * Fast, read-only extraction of signals from the current page DOM.
 * This runs inside the content script; it must be side-effect free except
 * for DOM reads — no mutations.
 */

import {
  BRAND_KEYWORDS,
  BROWSER_LOCK_PATTERNS,
  CRYPTO_PATTERNS,
  EMAIL_HOST_HINTS,
  GIFT_CARD_PATTERN,
  SUSPICIOUS_PHRASES,
} from '@shared/constants';
import type { PageSignals } from '@shared/types';
import { dedupe } from '@shared/utils';
import { isWebmailHost, scanWebmail } from './webmailDetectors';

const VISIBLE_TEXT_BUDGET = 12_000;

export function collectPageSignals(): PageSignals {
  const url = location.href;
  const title = document.title ?? '';
  const meta =
    document.querySelector('meta[name="description"]')?.getAttribute('content') ??
    document.querySelector('meta[property="og:description"]')?.getAttribute('content') ??
    '';

  const visibleText = extractVisibleText(VISIBLE_TEXT_BUDGET);

  const phrases: string[] = [];
  for (const { pattern, label } of SUSPICIOUS_PHRASES) {
    if (pattern.test(visibleText)) phrases.push(label);
  }
  for (const pat of BROWSER_LOCK_PATTERNS) {
    if (pat.test(visibleText)) phrases.push('Fake browser / device lock');
  }
  const crypto = CRYPTO_PATTERNS.some((p) => p.test(visibleText));

  const brandHits = dedupe(
    BRAND_KEYWORDS.filter((b) => {
      const re = new RegExp(`\\b${escapeRegex(b)}\\b`, 'i');
      return re.test(visibleText) || re.test(title) || re.test(meta);
    }) as string[],
  ).slice(0, 6);

  const { formCount, hasLoginForm, hasPasswordField, hasCreditCardField } = inspectForms();

  let webmailProvider: string | undefined;
  let webmailSignals: PageSignals['webmailSignals'];
  try {
    if (isWebmailHost(location.hostname)) {
      const res = scanWebmail();
      if (res.message) {
        webmailProvider = res.message.provider;
        webmailSignals = res.signals.map((s) => ({
          id: s.id,
          label: s.label,
          weight: s.weight,
          detail: s.detail,
        }));
      }
    }
  } catch (err) {
    console.debug('[SafeBrowse] webmail scan failed:', (err as Error).message);
  }

  return {
    url,
    title,
    metaDescription: meta,
    hasPasswordField,
    hasCreditCardField,
    hasLoginForm,
    formCount,
    iframeCount: document.querySelectorAll('iframe').length,
    visibleText: visibleText.slice(0, VISIBLE_TEXT_BUDGET),
    suspiciousPhrases: dedupe(phrases),
    brandImpersonations: brandHits,
    fullScreenOverlay: detectFullScreenOverlay(),
    disablesRightClick: detectRightClickDisabled(),
    notificationPromptAbuse: detectNotificationAbuse(),
    clipboardHooks: detectClipboardHooks(),
    walletConnectPrompt: crypto && /\bconnect wallet\b/i.test(visibleText),
    seedPhrasePrompt: /\b(seed phrase|recovery phrase|private key)\b/i.test(visibleText),
    phoneNumbersInSupportContext: extractSupportPhones(visibleText),
    giftCardLanguage: GIFT_CARD_PATTERN.test(visibleText),
    isLikelyEmail: isLikelyEmailUi(url, visibleText) || Boolean(webmailProvider),
    downloadCtas: countDownloadCtas(),
    webmailProvider,
    webmailSignals,
  };
}

/* ------------------------------ helpers --------------------------------- */

function extractVisibleText(budget: number): string {
  const body = document.body;
  if (!body) return '';
  // Use innerText to approximate what the user sees; innerText is expensive on
  // huge pages, so we first try a NodeIterator over a reasonable subset.
  let collected = '';
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
      const style = parent.ownerDocument?.defaultView?.getComputedStyle(parent);
      if (style && (style.visibility === 'hidden' || style.display === 'none')) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  while (collected.length < budget) {
    const next = walker.nextNode();
    if (!next) break;
    collected += ` ${next.nodeValue?.trim() ?? ''}`;
  }
  if (!collected.trim()) {
    // Fallback to innerText (slower but complete).
    try {
      collected = (body.innerText || '').slice(0, budget);
    } catch {
      collected = '';
    }
  }
  return collected;
}

function inspectForms(): {
  formCount: number;
  hasLoginForm: boolean;
  hasPasswordField: boolean;
  hasCreditCardField: boolean;
} {
  const forms = Array.from(document.forms);
  let hasPasswordField = false;
  let hasCreditCardField = false;
  let hasLoginForm = false;

  const passwordInputs = document.querySelectorAll('input[type="password"]');
  hasPasswordField = passwordInputs.length > 0;

  for (const form of forms) {
    const inputs = Array.from(form.querySelectorAll('input'));
    const typesAndNames = inputs
      .map((i) => `${i.type} ${i.name} ${i.autocomplete} ${i.placeholder ?? ''}`.toLowerCase())
      .join(' ');
    if (typesAndNames.includes('password')) hasLoginForm = true;
    if (/cc[-_ ]?num|card[-_ ]?number|credit[-_ ]?card|cvv|cvc|exp.*(month|year)/i.test(typesAndNames)) {
      hasCreditCardField = true;
    }
  }
  return { formCount: forms.length, hasLoginForm, hasPasswordField, hasCreditCardField };
}

function detectFullScreenOverlay(): boolean {
  const candidates = document.querySelectorAll<HTMLElement>('div,section,aside');
  const { innerWidth: w, innerHeight: h } = window;
  for (const el of Array.from(candidates).slice(0, 400)) {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (
      rect.width > w * 0.9 &&
      rect.height > h * 0.9 &&
      (style.position === 'fixed' || style.position === 'sticky') &&
      parseInt(style.zIndex || '0', 10) >= 1000 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden'
    ) {
      return true;
    }
  }
  return false;
}

function detectRightClickDisabled(): boolean {
  // We can't reliably read event handlers set via addEventListener. Use a
  // heuristic: inline attributes on body/html.
  const attrs = ['oncontextmenu', 'onkeydown', 'onselectstart'];
  const targets = [document.documentElement, document.body].filter(Boolean) as HTMLElement[];
  return targets.some((el) => attrs.some((a) => el?.getAttribute(a)));
}

function detectNotificationAbuse(): boolean {
  try {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'denied' || Notification.permission === 'granted') return false;
    // Pages that call requestPermission immediately are often abusive. We can
    // only see the permission state here; the actual abuse detection is a
    // heuristic based on how quickly a prompt appears.
    return (window as any).__sb_notificationPromptCount >= 1;
  } catch {
    return false;
  }
}

function detectClipboardHooks(): boolean {
  // We can't introspect attached listeners from an isolated world. Use a
  // heuristic: pages with oncopy/oncut attributes or visible "copy disabled" banners.
  const bodyAttrs = ['oncopy', 'oncut', 'onpaste'];
  if (document.body && bodyAttrs.some((a) => document.body?.getAttribute(a))) return true;
  return false;
}

function extractSupportPhones(text: string): string[] {
  // Only flag when the phone number appears near support/call-now language.
  const phoneRe = /(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
  const hits: string[] = [];
  const supportCtx = /\b(support|call|toll\s?free|helpline|microsoft|apple|google|windows)\b/i;
  let m: RegExpExecArray | null;
  while ((m = phoneRe.exec(text))) {
    const window40 = text.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60);
    if (supportCtx.test(window40)) hits.push(m[0]);
    if (hits.length >= 5) break;
  }
  return dedupe(hits);
}

function isLikelyEmailUi(url: string, text: string): boolean {
  try {
    const host = new URL(url).hostname;
    if (EMAIL_HOST_HINTS.some((h) => host === h || host.endsWith(`.${h}`))) return true;
  } catch {
    /* ignore */
  }
  return /\bfrom:\s+.+\b.+@.+\..+/i.test(text) && /\bsubject:/i.test(text);
}

function countDownloadCtas(): number {
  const ctas = document.querySelectorAll<HTMLElement>('a,button');
  let count = 0;
  for (const el of Array.from(ctas).slice(0, 600)) {
    const label = (el.innerText || '').trim().toLowerCase();
    if (!label) continue;
    if (/^(download|install|update now|get the app|click to install)/.test(label)) count++;
  }
  return count;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
