/**
 * Constant tables for heuristics: brand keywords, suspicious TLDs,
 * social-engineering phrases, etc. Kept in one place so they can be tweaked
 * or later replaced by remote configuration.
 */

import type { UserSettings } from './types';

export const STORAGE_KEYS = {
  settings: 'sb_settings',
  history: 'sb_history',
  ignoreOnce: 'sb_ignore_once',
  lastResults: 'sb_last_results',
} as const;

export const HISTORY_LIMIT = 100;

export const DEFAULT_SETTINGS: UserSettings = {
  autoScan: true,
  showWarnings: true,
  blockDangerous: true,
  seniorMode: false,
  aggressiveMode: false,
  trustedDomains: [],
};

/** Risk tier thresholds (inclusive lower bound). */
export const RISK_TIERS = {
  safe: 0,
  caution: 25,
  suspicious: 50,
  dangerous: 75,
} as const;

/** Brands frequently impersonated in phishing and scams. */
export const BRAND_KEYWORDS = [
  'microsoft',
  'office365',
  'outlook',
  'google',
  'gmail',
  'apple',
  'icloud',
  'paypal',
  'amazon',
  'netflix',
  'coinbase',
  'binance',
  'metamask',
  'chase',
  'wellsfargo',
  'bankofamerica',
  'citibank',
  'usbank',
  'venmo',
  'zelle',
  'irs',
  'usps',
  'fedex',
  'dhl',
  'ups',
  'facebook',
  'instagram',
  'whatsapp',
  'linkedin',
  'docusign',
] as const;

/**
 * Common typo/homoglyph variants observed in phishing kits. Used for
 * fast exact-match checks in addition to the generic mixed-script detector.
 */
export const TYPOSQUAT_VARIANTS: Record<string, string> = {
  micros0ft: 'microsoft',
  rnicrosoft: 'microsoft',
  mircosoft: 'microsoft',
  paypaI: 'paypal',
  paypa1: 'paypal',
  goog1e: 'google',
  gooogle: 'google',
  arnazon: 'amazon',
  amaz0n: 'amazon',
  app1e: 'apple',
  faceb00k: 'facebook',
  netfIix: 'netflix',
  c0inbase: 'coinbase',
  metarnask: 'metamask',
};

/** TLDs disproportionately common in scams and abuse reports. */
export const SUSPICIOUS_TLDS = new Set([
  'zip',
  'mov',
  'xyz',
  'top',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'click',
  'country',
  'work',
  'support',
  'rest',
  'quest',
  'loan',
  'cam',
  'men',
  'bid',
  'trade',
  'review',
  'stream',
  'download',
  'date',
  'racing',
  'win',
  'party',
  'kim',
  'mom',
]);

/** Phrase families used by the social-engineering detector. */
export const SUSPICIOUS_PHRASES: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /\baccount (will be|is being) suspended\b/i, label: 'Account suspension threat', weight: 15 },
  { pattern: /\bact now\b|\bimmediately\b|\burgent(ly)?\b/i, label: 'Urgency language', weight: 8 },
  { pattern: /\bverify (your|the) (account|identity|information)\b/i, label: 'Verify-your-account prompt', weight: 12 },
  { pattern: /\b(click|tap) here to (secure|verify|confirm|activate)\b/i, label: 'Generic "click here" CTA', weight: 8 },
  { pattern: /\binvoice\b|\breceipt\b|\bpayment (failed|declined)\b/i, label: 'Fake invoice / payment language', weight: 8 },
  { pattern: /\bgift card(s)?\b|\bapple pay cards?\b|\bsteam cards?\b/i, label: 'Gift card request', weight: 18 },
  { pattern: /\bwire transfer\b|\bbank transfer\b.*\burgent\b/i, label: 'Urgent wire-transfer request', weight: 14 },
  { pattern: /\bcall (this|the) number\b|\bcontact (support|microsoft|apple) (now|immediately)\b/i, label: 'Fake support phone prompt', weight: 18 },
  { pattern: /\bvirus (detected|found)\b|\byour (computer|pc|device) is infected\b/i, label: 'Fake virus / infection alert', weight: 22 },
  { pattern: /\bwindows defender\b.*\balert\b/i, label: 'Fake Windows Defender alert', weight: 20 },
  { pattern: /\bconnect your wallet\b|\bwallet connect\b/i, label: 'Wallet connection prompt', weight: 14 },
  { pattern: /\bseed phrase\b|\brecovery phrase\b|\bprivate key\b/i, label: 'Seed / recovery phrase prompt', weight: 25 },
  { pattern: /\b(free|claim) airdrop\b/i, label: 'Crypto airdrop lure', weight: 14 },
  { pattern: /\blogin to continue\b|\bsign in to (continue|verify)\b/i, label: 'Forced sign-in prompt', weight: 6 },
  { pattern: /\bboss\b.*\b(urgent|need|favor)\b/i, label: 'Boss/authority pretext', weight: 10 },
  { pattern: /\blegal action\b|\blawsuit\b|\bpolice\b/i, label: 'Legal-threat pressure', weight: 10 },
  { pattern: /\bfinal warning\b|\blast (chance|notice)\b/i, label: 'Final-warning pressure', weight: 8 },
  { pattern: /\bdownload (now|update|the security patch)\b/i, label: 'Suspicious download CTA', weight: 10 },
];

export const GIFT_CARD_PATTERN = /\b(gift|prepaid|google play|apple|steam|amazon) (card|cards|voucher|vouchers)\b/i;

export const BROWSER_LOCK_PATTERNS: RegExp[] = [
  /your (browser|computer|system) (has been|is) locked/i,
  /do not close this window/i,
  /call (microsoft|apple|google) support/i,
];

export const CRYPTO_PATTERNS: RegExp[] = [
  /\bconnect wallet\b/i,
  /\bapprove transaction\b/i,
  /\bclaim your airdrop\b/i,
];

export const EMAIL_HOST_HINTS = [
  'mail.google.com',
  'outlook.live.com',
  'outlook.office.com',
  'outlook.office365.com',
  'mail.yahoo.com',
  'mail.aol.com',
  'mail.proton.me',
];

export const SENIOR_MODE_COPY = {
  suspicious:
    'This page may be trying to trick you. Do not enter your password, credit card, or personal details.',
  dangerous:
    'This page looks dangerous. It is safer to leave this page now. Do not enter anything, call any numbers, or download files.',
  recommended: 'If you did not expect this page, close it and go back to a site you trust.',
} as const;

/** Phrases that slightly reduce risk (clear transactional indicators, etc.) */
export const TRUST_PHRASES: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /\bterms of service\b/i, label: 'Includes terms of service', weight: -2 },
  { pattern: /\bprivacy policy\b/i, label: 'Includes privacy policy', weight: -2 },
  { pattern: /\bcontact us\b/i, label: 'Has contact page', weight: -1 },
];
