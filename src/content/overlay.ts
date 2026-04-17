/**
 * In-page warning banner rendered by the content script. Uses a Shadow DOM
 * host so the page's CSS cannot restyle our UI and our CSS cannot leak.
 *
 * Stage 2 additions:
 *   - Senior Mode: larger icons, plain-language copy, larger tap targets.
 *   - Keyboard support: Esc dismisses the banner, Tab cycles through actions.
 *   - Tight ARIA roles so screen readers announce the warning.
 */

import type { RiskLevel, ScanResult } from '@shared/types';

const HOST_ID = '__safebrowse_ai_overlay_host__';

export function renderOverlay(result: ScanResult, seniorMode: boolean): void {
  removeOverlay();

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText =
    'all: initial; position: fixed; inset: 0 0 auto 0; z-index: 2147483646; pointer-events: none;';
  const root = host.attachShadow({ mode: 'open' });

  root.innerHTML = `<style>${css(seniorMode)}</style><div class="wrap ${result.riskLevel}" role="alertdialog" aria-live="assertive" aria-label="SafeBrowse AI warning"></div>`;

  const wrap = root.querySelector<HTMLDivElement>('.wrap')!;

  const icon = document.createElement('div');
  icon.className = 'icon';
  icon.textContent = glyphFor(result.riskLevel);
  icon.setAttribute('aria-hidden', 'true');

  const body = document.createElement('div');
  body.style.flex = '1';

  const title = document.createElement('h2');
  title.textContent = titleFor(result, seniorMode);

  const short = document.createElement('p');
  short.textContent = result.shortExplanation;

  body.appendChild(title);
  body.appendChild(short);

  if (result.reasons.length) {
    const ul = document.createElement('ul');
    for (const r of result.reasons.slice(0, 4)) {
      const li = document.createElement('li');
      li.textContent = r;
      ul.appendChild(li);
    }
    body.appendChild(ul);
  }

  const score = document.createElement('div');
  score.className = 'score';
  score.textContent = `Risk score ${Math.round(result.score)} / 100 · ${labelFor(result.riskLevel)}`;
  body.appendChild(score);

  const actions = document.createElement('div');
  actions.className = 'actions';

  const back = button('Go back', 'primary', () => {
    if (history.length > 1) history.back();
    else window.close();
  });
  back.autofocus = true;

  const ignore = button(seniorMode ? 'I understand — ignore once' : 'Ignore once', 'secondary', async () => {
    try {
      await chrome.runtime.sendMessage({
        action: 'ignoreWarningOnce',
        payload: { url: result.url },
      });
    } catch {
      /* non-fatal */
    }
    removeOverlay();
  });

  const trust = button(seniorMode ? 'Trust this website' : 'Trust this site', 'secondary', async () => {
    try {
      const hostname = new URL(result.url).hostname;
      await chrome.runtime.sendMessage({
        action: 'saveTrustedDomain',
        payload: { domain: hostname },
      });
    } catch {
      /* ignore */
    }
    removeOverlay();
  });

  const learn = button('Learn more', 'link', () => {
    try {
      chrome.runtime.sendMessage({ action: 'getCurrentScanResult' });
    } catch {
      /* ignore */
    }
  });

  actions.append(back, ignore, trust, learn);
  body.appendChild(actions);

  const close = button('×', 'close', () => removeOverlay());
  close.setAttribute('aria-label', 'Dismiss');

  wrap.append(icon, body, close);

  // Esc dismisses.
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      removeOverlay();
    }
  };
  wrap.addEventListener('keydown', onKey);

  (document.documentElement || document.body).appendChild(host);

  // Focus the safe action by default.
  setTimeout(() => back.focus(), 50);
}

export function removeOverlay(): void {
  document.getElementById(HOST_ID)?.remove();
}

/* ------------------------------ helpers --------------------------------- */

function button(label: string, variant: 'primary' | 'secondary' | 'link' | 'close', onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.textContent = label;
  btn.className = variant;
  btn.type = 'button';
  btn.addEventListener('click', onClick);
  return btn;
}

function glyphFor(level: RiskLevel): string {
  switch (level) {
    case 'dangerous':
      return '⚠';
    case 'suspicious':
      return '!';
    case 'caution':
      return 'ℹ';
    default:
      return '✓';
  }
}

function labelFor(level: RiskLevel): string {
  switch (level) {
    case 'dangerous':
      return 'Dangerous';
    case 'suspicious':
      return 'Suspicious';
    case 'caution':
      return 'Caution';
    default:
      return 'Safe';
  }
}

function titleFor(result: ScanResult, seniorMode: boolean): string {
  if (seniorMode) {
    if (result.riskLevel === 'dangerous') return 'This page may be dangerous';
    if (result.riskLevel === 'suspicious') return 'This page may be trying to fool you';
    return 'Some warning signs on this page';
  }
  switch (result.riskLevel) {
    case 'dangerous':
      return 'Dangerous page detected';
    case 'suspicious':
      return 'This page shows phishing or scam signs';
    case 'caution':
      return 'Some warning signs on this page';
    default:
      return 'SafeBrowse AI';
  }
}

function css(seniorMode: boolean): string {
  const pad = seniorMode ? '20px 22px' : '14px 16px';
  const gap = seniorMode ? '16px' : '14px';
  const iconSize = seniorMode ? '48px' : '36px';
  const iconFont = seniorMode ? '28px' : '22px';
  const titleSize = seniorMode ? '20px' : '16px';
  const paraSize = seniorMode ? '17px' : '14px';
  const listSize = seniorMode ? '16px' : '13px';
  const btnPad = seniorMode ? '12px 18px' : '8px 12px';
  const btnFont = seniorMode ? '16px' : '13px';

  return `
    :host, * { box-sizing: border-box; }
    .wrap {
      pointer-events: auto;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      margin: 12px auto;
      max-width: 760px;
      padding: ${pad};
      border-radius: 14px;
      box-shadow: 0 14px 42px rgba(0,0,0,0.22);
      border: 1px solid rgba(0,0,0,0.06);
      display: flex;
      gap: ${gap};
      align-items: flex-start;
      background: #fff;
    }
    .wrap.dangerous { background: #fff1f2; border-color: #fecdd3; }
    .wrap.suspicious { background: #fff7ed; border-color: #fed7aa; }
    .wrap.caution { background: #fefce8; border-color: #fde68a; }
    .icon {
      flex: 0 0 auto;
      width: ${iconSize}; height: ${iconSize};
      border-radius: 999px;
      display: flex; align-items: center; justify-content: center;
      font-size: ${iconFont};
      font-weight: 700;
      background: #f1f5f9;
    }
    .dangerous .icon { background: #fee2e2; color: #b91c1c; }
    .suspicious .icon { background: #ffedd5; color: #c2410c; }
    .caution .icon { background: #fef3c7; color: #a16207; }
    h2 {
      font-size: ${titleSize}; margin: 0 0 4px 0; font-weight: 700; color: #0f172a;
    }
    p {
      margin: 0; font-size: ${paraSize}; line-height: 1.5; color: #1f2937;
    }
    ul {
      margin: 8px 0 0 18px; padding: 0; color: #334155; font-size: ${listSize};
    }
    li { line-height: 1.4; margin: 2px 0; }
    .actions {
      display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap;
    }
    button {
      all: unset; cursor: pointer;
      padding: ${btnPad};
      border-radius: 10px;
      font-size: ${btnFont};
      font-weight: 600;
      border: 1px solid transparent;
      font-family: inherit;
    }
    button.primary { background: #0f172a; color: white; }
    button.secondary { background: white; color: #0f172a; border-color: #cbd5e1; }
    button.link { background: transparent; color: #0369a1; padding: ${btnPad}; }
    button.close {
      margin-left: auto; background: transparent; color: #64748b; border: 0;
      font-size: ${seniorMode ? '28px' : '22px'};
      line-height: 1; padding: 0 8px;
    }
    button:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }
    .score {
      font-size: ${seniorMode ? '13px' : '12px'};
      color: #475569;
      margin-top: 8px;
      letter-spacing: 0.02em;
    }
  `;
}
