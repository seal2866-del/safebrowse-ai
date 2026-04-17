/**
 * Core type definitions shared across the extension.
 *
 * These types are used by the background service worker, content scripts,
 * popup and options pages. Keep this file dependency-free (no imports) so it
 * can be consumed from every context.
 */

export type RiskLevel = 'safe' | 'caution' | 'suspicious' | 'dangerous';

/** A single signal fired by a detector. */
export interface RiskSignal {
  /** Machine-readable id of the rule (e.g. "url.punycode"). */
  id: string;
  /** Category used for grouping/weighting. */
  category:
    | 'url'
    | 'impersonation'
    | 'credential'
    | 'social_engineering'
    | 'visual_trap'
    | 'email'
    | 'download'
    | 'crypto'
    | 'trust';
  /** Human-readable short label used in UI lists. */
  label: string;
  /** Score contribution (positive = risk, negative = trust offset). */
  weight: number;
  /** Optional extra details for tooltips/detailed explanations. */
  detail?: string;
}

export interface UrlAnalysis {
  href: string;
  hostname: string;
  protocol: string;
  tld: string;
  isIp: boolean;
  isPunycode: boolean;
  subdomainCount: number;
  containsBrandKeyword: string | null;
  suspiciousTld: boolean;
  mixedScript: boolean;
  typosquatCandidate: string | null;
  hyphenCount: number;
  domainLength: number;
}

export interface WebmailSignalPayload {
  id: string;
  label: string;
  weight: number;
  detail?: string;
}

export interface PageSignals {
  url: string;
  title: string;
  metaDescription: string;
  hasPasswordField: boolean;
  hasCreditCardField: boolean;
  hasLoginForm: boolean;
  formCount: number;
  iframeCount: number;
  visibleText: string;
  suspiciousPhrases: string[];
  brandImpersonations: string[];
  fullScreenOverlay: boolean;
  disablesRightClick: boolean;
  notificationPromptAbuse: boolean;
  clipboardHooks: boolean;
  walletConnectPrompt: boolean;
  seedPhrasePrompt: boolean;
  phoneNumbersInSupportContext: string[];
  giftCardLanguage: boolean;
  isLikelyEmail: boolean;
  downloadCtas: number;
  /** Webmail-specific findings (Gmail / Outlook / Teams / Yahoo / Proton). */
  webmailProvider?: string;
  webmailSignals?: WebmailSignalPayload[];
}

export interface ScanResult {
  url: string;
  title: string;
  score: number;
  riskLevel: RiskLevel;
  reasons: string[];
  shortExplanation: string;
  detailedExplanation: string;
  timestamp: number;
  signals: RiskSignal[];
  trusted?: boolean;
  ignored?: boolean;
}

export interface UserSettings {
  autoScan: boolean;
  showWarnings: boolean;
  blockDangerous: boolean;
  seniorMode: boolean;
  aggressiveMode: boolean;
  trustedDomains: string[];
}

/** Snapshot persisted in chrome.storage for a single site visit. */
export interface HistoryEntry extends ScanResult {
  /** Tab id at scan time; useful for dedupe but not persisted as key. */
  tabId?: number;
}

/* ------------------------------ Messaging ------------------------------- */

export type MessageAction =
  | 'scanCurrentPage'
  | 'getCurrentScanResult'
  | 'saveTrustedDomain'
  | 'removeTrustedDomain'
  | 'ignoreWarningOnce'
  | 'getHistory'
  | 'clearHistory'
  | 'updateSettings'
  | 'getSettings'
  | 'pageSignalsReady'
  | 'showOverlay'
  | 'dismissOverlay';

export interface BaseMessage<A extends MessageAction, P = unknown> {
  action: A;
  payload?: P;
  /** Optional tab id if the sender is not a content script. */
  tabId?: number;
}

export type ScanCurrentPageMessage = BaseMessage<'scanCurrentPage', { force?: boolean }>;
export type GetCurrentScanResultMessage = BaseMessage<'getCurrentScanResult'>;
export type SaveTrustedDomainMessage = BaseMessage<'saveTrustedDomain', { domain: string }>;
export type RemoveTrustedDomainMessage = BaseMessage<'removeTrustedDomain', { domain: string }>;
export type IgnoreWarningOnceMessage = BaseMessage<'ignoreWarningOnce', { url: string }>;
export type GetHistoryMessage = BaseMessage<'getHistory'>;
export type ClearHistoryMessage = BaseMessage<'clearHistory'>;
export type UpdateSettingsMessage = BaseMessage<'updateSettings', Partial<UserSettings>>;
export type GetSettingsMessage = BaseMessage<'getSettings'>;
export type PageSignalsReadyMessage = BaseMessage<'pageSignalsReady', PageSignals>;
export type ShowOverlayMessage = BaseMessage<'showOverlay', ScanResult>;
export type DismissOverlayMessage = BaseMessage<'dismissOverlay'>;

export type ExtensionMessage =
  | ScanCurrentPageMessage
  | GetCurrentScanResultMessage
  | SaveTrustedDomainMessage
  | RemoveTrustedDomainMessage
  | IgnoreWarningOnceMessage
  | GetHistoryMessage
  | ClearHistoryMessage
  | UpdateSettingsMessage
  | GetSettingsMessage
  | PageSignalsReadyMessage
  | ShowOverlayMessage
  | DismissOverlayMessage;

export interface MessageResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
