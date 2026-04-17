/**
 * Web-based email / chat heuristic module.
 *
 * SafeBrowse AI cannot read IMAP/Graph APIs — but the user's browser already
 * has the rendered email in front of them. We reach into the DOM of Gmail,
 * Outlook Web, Yahoo Mail, Proton, and Microsoft Teams Web to extract the
 * most recently-opened message body and sender, and surface extra signals:
 *
 *   - Impersonation mismatch (display name says "Microsoft" but reply-to is random)
 *   - "Boss pretext" urgency + gift-card asks in the body
 *   - Look-alike sender domains (typosquat of known brands)
 *   - "Please click here to verify/reset password" language in email
 *
 * All extractors are defensive: if selectors change (which they will), we
 * silently return null and fall back to the generic page scanner.
 */

import { BRAND_KEYWORDS, EMAIL_HOST_HINTS } from '@shared/constants';
import { detectTyposquat } from '@shared/urlAnalysis';
import { normalizeHostname, stripWww } from '@shared/utils';

export interface WebmailMessage {
  /** "gmail" | "outlook" | "yahoo" | "proton" | "teams" */
  provider: string;
  /** Sender display name, if any. */
  senderName?: string;
  /** Sender email address, if any. */
  senderAddress?: string;
  /** Subject line, if any. */
  subject?: string;
  /** Plain-text body (truncated). */
  body: string;
}

export interface WebmailSignal {
  id: string;
  label: string;
  weight: number;
  detail?: string;
}

export interface WebmailScanResult {
  message: WebmailMessage | null;
  signals: WebmailSignal[];
}

const BODY_BUDGET = 6000;

export function scanWebmail(): WebmailScanResult {
  const message = extractMessage();
  if (!message) return { message: null, signals: [] };
  return { message, signals: scoreMessage(message) };
}

/* ---------------------------- detection --------------------------------- */

export function isWebmailHost(hostname: string): boolean {
  const h = normalizeHostname(hostname);
  return (
    EMAIL_HOST_HINTS.some((hint) => h === hint || h.endsWith(`.${hint}`)) ||
    h.endsWith('mail.proton.me') ||
    h === 'teams.microsoft.com' ||
    h === 'teams.live.com'
  );
}

function extractMessage(): WebmailMessage | null {
  try {
    const host = normalizeHostname(location.hostname);
    if (host.endsWith('mail.google.com')) return extractGmail();
    if (host.endsWith('outlook.live.com') || host.endsWith('outlook.office.com') || host.endsWith('outlook.office365.com')) {
      return extractOutlook();
    }
    if (host.endsWith('mail.yahoo.com')) return extractYahoo();
    if (host.endsWith('mail.proton.me')) return extractProton();
    if (host === 'teams.microsoft.com' || host === 'teams.live.com') return extractTeams();
  } catch {
    /* ignore */
  }
  return null;
}

function truncate(s: string | null | undefined, max = BODY_BUDGET): string {
  return (s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Extract from Gmail conversation view. */
function extractGmail(): WebmailMessage | null {
  // Gmail surfaces message bodies as role="listitem" inside role="list", with
  // sender info in spans carrying email attributes.
  const body = document.querySelector<HTMLElement>('div.a3s, div[role="listitem"] div[dir="ltr"]');
  if (!body) return null;
  const subject = document.querySelector<HTMLElement>('h2.hP, [data-thread-perm-id] h2')?.innerText;
  const senderAnchor = document.querySelector<HTMLElement>('span[email], span.gD');
  const senderName = senderAnchor?.getAttribute('name') || senderAnchor?.innerText;
  const senderAddress = senderAnchor?.getAttribute('email') ?? undefined;
  return {
    provider: 'gmail',
    senderName: senderName || undefined,
    senderAddress,
    subject: truncate(subject, 300),
    body: truncate(body.innerText),
  };
}

/** Extract from Outlook Web (modern react UI). */
function extractOutlook(): WebmailMessage | null {
  // The reading pane lives under [role="document"] with sender metadata in
  // [data-testid="messageHeader"]. Selectors change often — fall back gracefully.
  const body = document.querySelector<HTMLElement>('[role="document"], [aria-label*="Message body"]');
  if (!body) return null;
  const subject = document.querySelector<HTMLElement>(
    '[role="heading"][aria-level="2"], [data-testid="subject"]',
  )?.innerText;
  const sender = document.querySelector<HTMLElement>(
    '[data-testid="message-sender"], [data-testid="OmsSender"]',
  );
  const senderName = sender?.innerText?.split('\n')[0];
  // Outlook often exposes "<name> <email@domain>"
  const match = sender?.innerText?.match(/<([^>\s]+@[^>\s]+)>/);
  return {
    provider: 'outlook',
    senderName: truncate(senderName, 120) || undefined,
    senderAddress: match?.[1],
    subject: truncate(subject, 300),
    body: truncate(body.innerText),
  };
}

function extractYahoo(): WebmailMessage | null {
  const body = document.querySelector<HTMLElement>('[data-test-id="message-view-body"], .msg-body');
  if (!body) return null;
  const subject = document.querySelector<HTMLElement>('[data-test-id="message-subject"]')?.innerText;
  const sender = document.querySelector<HTMLElement>('[data-test-id="message-from-sender"]');
  return {
    provider: 'yahoo',
    senderName: truncate(sender?.innerText, 120) || undefined,
    subject: truncate(subject, 300),
    body: truncate(body.innerText),
  };
}

function extractProton(): WebmailMessage | null {
  const body = document.querySelector<HTMLElement>('[data-testid="message-content:body"], .message-content');
  if (!body) return null;
  const subject = document.querySelector<HTMLElement>('h1.message-subject, [data-testid="conversation-subject"]')?.innerText;
  const sender = document.querySelector<HTMLElement>('[data-testid="recipients:sender"]');
  return {
    provider: 'proton',
    senderName: truncate(sender?.innerText, 120) || undefined,
    subject: truncate(subject, 300),
    body: truncate(body.innerText),
  };
}

function extractTeams(): WebmailMessage | null {
  // Teams chat messages are rendered as [data-tid="chat-pane-message"] or similar.
  const body = document.querySelector<HTMLElement>('[data-tid="chat-pane-message"], [role="region"][aria-label*="Message"]');
  if (!body) return null;
  const sender = document.querySelector<HTMLElement>('[data-tid="message-author"]');
  return {
    provider: 'teams',
    senderName: truncate(sender?.innerText, 120) || undefined,
    subject: undefined,
    body: truncate(body.innerText),
  };
}

/* ----------------------------- scoring ---------------------------------- */

function scoreMessage(m: WebmailMessage): WebmailSignal[] {
  const signals: WebmailSignal[] = [];
  const combined = `${m.senderName ?? ''} ${m.subject ?? ''} ${m.body}`;

  // Boss pretext: "CEO", "Boss", "I need a favour", "are you at your desk?"
  if (/\b(are you (at your desk|available|there))\b/i.test(combined) && /\b(need|urgent|quick|favor|favour|confidential)\b/i.test(combined)) {
    signals.push({
      id: 'webmail.boss_pretext',
      label: 'Email looks like a "CEO / boss" social engineering opener',
      weight: 14,
    });
  }

  // Gift-card ask in email.
  if (/\b(gift|apple|steam|google play|amazon) card(s)?\b/i.test(m.body) && /\b(buy|purchase|get|grab|send)\b/i.test(m.body)) {
    signals.push({
      id: 'webmail.gift_card_ask',
      label: 'Email asks you to buy gift cards',
      weight: 22,
    });
  }

  // Payroll / wire change pretext.
  if (/\b(direct deposit|payroll|bank (info|account|details))\b/i.test(combined) && /\b(update|change|new)\b/i.test(combined)) {
    signals.push({
      id: 'webmail.payroll_change',
      label: 'Email requests a payroll / direct-deposit change',
      weight: 14,
    });
  }

  // Password-reset or MFA bait links.
  if (/\b(reset|verify) (your )?(password|account|mfa)\b/i.test(combined)) {
    signals.push({
      id: 'webmail.password_reset',
      label: 'Email pushes you to reset a password or verify MFA',
      weight: 10,
    });
  }

  // Invoice / payment failed.
  if (/\b(invoice|payment failed|receipt attached|overdue)\b/i.test(combined)) {
    signals.push({
      id: 'webmail.invoice',
      label: 'Email claims an invoice or failed payment',
      weight: 8,
    });
  }

  // Sender display name says "Microsoft/Apple/Bank" but the address doesn't match.
  if (m.senderAddress) {
    const addr = m.senderAddress.toLowerCase();
    const domain = addr.split('@')[1] ?? '';
    const bare = stripWww(domain);
    const registrable = bare.split('.').slice(-2).join('.');

    // Display-name brand claim vs. sender domain mismatch.
    const displayLower = (m.senderName ?? '').toLowerCase();
    for (const brand of BRAND_KEYWORDS) {
      if (displayLower.includes(brand) && !registrable.includes(brand)) {
        signals.push({
          id: 'webmail.display_name_mismatch',
          label: `Display name mentions "${brand}" but email comes from ${registrable || domain}`,
          weight: 18,
        });
        break;
      }
    }
    // Typosquat sender.
    const typo = detectTyposquat(domain);
    if (typo) {
      signals.push({
        id: 'webmail.sender_typosquat',
        label: `Sender domain is a look-alike: ${typo}`,
        weight: 20,
      });
    }
  }

  return signals;
}
