/**
 * Full-page interstitial shown when a page is rated "dangerous" and the
 * user has "Block dangerous pages" enabled.
 *
 * Design goals:
 *   - Make the wrong action (ignoring the warning) noticeably harder than the
 *     right action (leaving the page).
 *   - Be readable in Senior Mode: larger text, simpler language, explicit
 *     "Do not enter..." guidance.
 *   - Survive hostile pages by rendering inside a Shadow DOM on the topmost
 *     possible host (`documentElement`) with a max z-index.
 *
 * Friction before bypass:
 *   - 5-second countdown before the "Continue anyway" button is enabled.
 *   - User must also type the word CONTINUE to confirm (typed-confirmation).
 */

import type { ScanResult } from '@shared/types';

const HOST_ID = '__safebrowse_ai_interstitial_host__';
const FRICTION_SECONDS = 5;
const CONFIRM_TOKEN = 'CONTINUE';

export interface InterstitialOptions {
  seniorMode: boolean;
}

export function renderInterstitial(result: ScanResult, opts: InterstitialOptions = { seniorMode: false }): void {
  removeInterstitial();

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647;';
  const root = host.attachShadow({ mode: 'open' });

  root.innerHTML = template(result, opts);

  wireUp(root, result, opts);

  (document.documentElement || document.body).appendChild(host);

  // Best-effort: pause autoplay on the page so audio/video attention traps don't run.
  try {
    document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((el) => el.pause());
  } catch {
    /* ignore */
  }
}

export function removeInterstitial(): void {
  document.getElementById(HOST_ID)?.remove();
}

/* ------------------------------ template -------------------------------- */

function template(result: ScanResult, opts: InterstitialOptions): string {
  const senior = opts.seniorMode;
  const headlineSize = senior ? '28px' : '24px';
  const paraSize = senior ? '18px' : '15px';
  const buttonPad = senior ? '14px 18px' : '12px 16px';
  const buttonFont = senior ? '17px' : '14px';

  const reasonsHtml = (result.reasons.length
    ? `<ul class="reasons">${result.reasons
        .slice(0, 5)
        .map((r) => `<li>${escapeHtml(r)}</li>`)
        .join('')}</ul>`
    : '');

  let host = '';
  try {
    host = new URL(result.url).hostname;
  } catch {
    host = result.url;
  }

  return `
    <style>
      :host, * { box-sizing: border-box; }
      .backdrop {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        position: fixed; inset: 0;
        background:
          radial-gradient(1200px 600px at 50% -20%, rgba(220,38,38,.28), rgba(0,0,0,0)),
          rgba(15,23,42,0.86);
        display: flex; align-items: center; justify-content: center;
        padding: 24px;
        backdrop-filter: blur(3px);
      }
      .card {
        max-width: 620px;
        width: 100%;
        background: white;
        border-radius: 20px;
        padding: ${senior ? '30px' : '26px'};
        box-shadow: 0 40px 80px rgba(0,0,0,0.45);
        color: #0f172a;
      }
      .eyebrow {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 4px 10px; border-radius: 999px;
        background: #fee2e2; color: #991b1b;
        font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
      }
      h1 {
        font-size: ${headlineSize}; margin: 10px 0 8px; color: #b91c1c; line-height: 1.2;
      }
      .host {
        font-size: ${paraSize}; margin: 0 0 14px; color: #334155;
        word-break: break-all;
      }
      .host code {
        background: #f1f5f9; padding: 2px 8px; border-radius: 6px;
      }
      p.lead {
        font-size: ${paraSize}; line-height: 1.55; margin: 0 0 10px; color: #1f2937;
      }
      .warning {
        background: #fff7ed;
        border: 1px solid #fed7aa;
        color: #7c2d12;
        padding: ${senior ? '14px 16px' : '10px 14px'};
        border-radius: 12px;
        font-size: ${paraSize};
        margin: 14px 0;
        line-height: 1.5;
      }
      .reasons {
        margin: 10px 0 16px; padding-left: 18px;
        color: #334155;
        font-size: ${senior ? '16px' : '13px'};
      }
      .reasons li { margin: 3px 0; line-height: 1.4; }

      .confirm-row {
        margin: 16px 0 8px;
        display: ${senior ? 'block' : 'flex'};
        gap: 10px; align-items: center;
      }
      .confirm-row label {
        font-size: ${senior ? '15px' : '13px'};
        color: #64748b;
        margin-bottom: ${senior ? '6px' : '0'};
        display: block;
      }
      .confirm-row input {
        flex: 1;
        padding: ${senior ? '12px 14px' : '10px 12px'};
        border: 1px solid #cbd5e1; border-radius: 10px;
        font-family: inherit; font-size: ${buttonFont};
        width: 100%;
      }

      .buttons {
        display: flex; gap: 10px; margin-top: 18px; flex-wrap: wrap;
      }
      button {
        flex: 1; min-width: 160px;
        padding: ${buttonPad};
        border-radius: 12px; cursor: pointer; font-weight: 700;
        border: 1px solid transparent; font-size: ${buttonFont};
        font-family: inherit;
      }
      button.safe {
        background: #0f172a; color: white;
      }
      button.danger {
        background: white; color: #b91c1c; border-color: #fecaca;
      }
      button.danger[disabled] {
        opacity: 0.55; cursor: not-allowed;
      }
      .hint {
        text-align: right; color: #94a3b8; margin-top: 10px; font-size: 12px;
      }
      .footer {
        margin-top: 14px; color: #64748b; font-size: 12px; line-height: 1.4;
      }
    </style>
    <div class="backdrop" role="alertdialog" aria-modal="true" aria-label="SafeBrowse AI danger warning">
      <div class="card">
        <span class="eyebrow">⚠ SafeBrowse AI blocked this page</span>
        <h1>${senior ? 'This page looks dangerous' : 'Dangerous page detected'}</h1>
        <p class="host">The site <code>${escapeHtml(host)}</code> triggered ${result.reasons.length} strong warning signal${result.reasons.length === 1 ? '' : 's'}.</p>
        <p class="lead">${escapeHtml(result.shortExplanation)}</p>
        ${reasonsHtml}
        <div class="warning">
          ${
            senior
              ? 'Do not enter any passwords, credit cards, or personal information. Do not call any phone number shown on this page. It is safest to go back.'
              : 'Do not enter passwords, payment details, or personal information. Do not call phone numbers shown on this page.'
          }
        </div>

        <div class="confirm-row" id="confirmRow" hidden>
          <label for="confirmInput">Type <strong>${CONFIRM_TOKEN}</strong> to continue anyway:</label>
          <input id="confirmInput" type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" />
        </div>

        <div class="buttons">
          <button id="back" class="safe" autofocus>← Go back to safety</button>
          <button id="continue" class="danger" disabled>Continue anyway (<span id="countdown">${FRICTION_SECONDS}</span>)</button>
        </div>
        <div class="hint" id="hint"></div>

        <div class="footer">
          SafeBrowse AI scored this page <strong>${Math.round(result.score)} / 100</strong>.
          You can remove this block in the extension settings, but please only continue if you are certain this page is safe.
        </div>
      </div>
    </div>
  `;
}

/* ------------------------------ behaviour ------------------------------- */

function wireUp(root: ShadowRoot, result: ScanResult, opts: InterstitialOptions): void {
  const back = root.getElementById('back') as HTMLButtonElement;
  const cont = root.getElementById('continue') as HTMLButtonElement;
  const countdownEl = root.getElementById('countdown') as HTMLSpanElement;
  const confirmRow = root.getElementById('confirmRow') as HTMLDivElement;
  const confirmInput = root.getElementById('confirmInput') as HTMLInputElement;
  const hint = root.getElementById('hint') as HTMLDivElement;

  back.addEventListener('click', () => {
    if (history.length > 1) history.back();
    else window.close();
  });

  let remaining = FRICTION_SECONDS;
  const tick = () => {
    remaining -= 1;
    if (countdownEl) countdownEl.textContent = String(Math.max(0, remaining));
    if (remaining <= 0) {
      clearInterval(timer);
      cont.textContent = 'Continue anyway';
      cont.disabled = false;
      confirmRow.hidden = false;
      confirmInput.focus();
    }
  };
  const timer = setInterval(tick, 1000);

  confirmInput.addEventListener('input', () => {
    const v = confirmInput.value.trim().toUpperCase();
    if (v && v !== CONFIRM_TOKEN && CONFIRM_TOKEN.startsWith(v)) {
      hint.textContent = '';
    } else if (v && v !== CONFIRM_TOKEN) {
      hint.textContent = `Type "${CONFIRM_TOKEN}" exactly to unlock.`;
    } else {
      hint.textContent = '';
    }
  });

  cont.addEventListener('click', async () => {
    if (cont.disabled) return;
    const typed = confirmInput.value.trim().toUpperCase();
    if (typed !== CONFIRM_TOKEN) {
      hint.textContent = `Type "${CONFIRM_TOKEN}" exactly to unlock.`;
      confirmInput.focus();
      return;
    }
    try {
      await chrome.runtime.sendMessage({
        action: 'ignoreWarningOnce',
        payload: { url: result.url },
      });
    } catch {
      /* non-fatal */
    }
    removeInterstitial();
  });

  // Keyboard: Escape = go back (the safer action).
  root.addEventListener('keydown', (e) => {
    const ke = e as KeyboardEvent;
    if (ke.key === 'Escape') {
      ke.preventDefault();
      back.click();
    }
  });

  // Ensure our focus ring stays inside the card.
  const trap = (ev: FocusEvent) => {
    const target = ev.target as HTMLElement | null;
    if (!target || !root.contains(target)) {
      back.focus();
    }
  };
  document.addEventListener('focusin', trap);
  // Cleanup trap when we're removed.
  new MutationObserver((muts) => {
    for (const m of muts) {
      m.removedNodes.forEach((n) => {
        if ((n as HTMLElement).id === HOST_ID) {
          document.removeEventListener('focusin', trap);
        }
      });
    }
  }).observe(document.documentElement, { childList: true });

  // Senior mode tweaks beyond the CSS template (focus management).
  if (opts.seniorMode) back.focus();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
