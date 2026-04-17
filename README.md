# SafeBrowse AI

AI-powered scam, phishing, and fraud detection for everyday users, seniors, and employees.

SafeBrowse AI is a Chrome extension (Manifest V3) that scans the pages you visit in real time for signs of phishing, impersonation, scam content, fake login pages, social-engineering language, crypto scams, and support-scam popups. It explains threats in plain English and is designed to be usable by non-technical users.

This repository ships **Stage 2** of the product. In addition to everything in Stage 1 (URL + DOM heuristics, React popup and options page, in-page warning banner, scan history, senior mode, trusted-domains management), Stage 2 adds:

- A polished full-page interstitial for dangerous pages, with a 5-second forced delay and a typed-confirmation ("type CONTINUE") before the bypass unlocks.
- A richer Senior Mode across the overlay banner and interstitial: larger type, plainer language, bigger tap targets, stronger focus ring.
- A richer history page inside the popup with live search, risk-level filter chips, and expandable rows that expose the full set of reasons + quick actions ("Trust domain", "Open URL").
- Dedicated **webmail detectors** for Gmail, Outlook Web, Yahoo Mail, Proton Mail, and Microsoft Teams Web. These extract the currently-open message body and sender, then surface specific signals: boss / CEO pretexts, gift-card asks, payroll-change requests, password-reset bait, sender display-name spoofing, and sender-domain typosquats.

Stage 3 will focus on scoring calibration, optional external reputation lookups, and enterprise / caregiver mode.

## Features

- Real-time URL risk analysis (punycode, IP hosts, suspicious TLDs, typosquatting, brand impersonation).
- Page content scanning for scam phrases, urgency language, fake support phone numbers, gift-card scams, crypto wallet-drain patterns, fake invoice language, and browser-lock scams.
- Webmail-aware detectors for Gmail, Outlook Web, Yahoo Mail, Proton Mail, and Microsoft Teams Web — boss pretexts, gift-card asks, payroll-change requests, password-reset bait, spoofed display names, and typosquat sender domains.
- Explainable risk score (0–100) mapped to Safe / Caution / Suspicious / Dangerous tiers.
- Plain-English explanations of why a page was flagged, with a dedicated Senior Mode voice.
- In-page warning banner with "Go back", "Ignore once", "Trust site", and "Learn more" actions, plus Esc-to-dismiss and focus-trapped buttons.
- Polished full-page interstitial for dangerous pages, with a forced countdown and typed confirmation before bypass.
- Popup dashboard with current risk, reasons, searchable/filterable scan history, and Senior Mode toggle.
- Options page for toggling features and managing trusted domains.
- 100% local-first detection — no data leaves your browser.

## Project structure

```
safebrowse-ai/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── manifest.json
│   └── icons/  (16 / 48 / 128 px)
└── src/
    ├── background/   Service worker: scanner, storage, messaging
    ├── content/      DOM scanner, page signal extraction, in-page overlays
    ├── popup/        React popup UI
    ├── options/      React options/settings UI
    └── shared/       Types, constants, utilities, risk engine, explanation engine
```

## How scoring works

The risk engine produces a list of **signals**, each with a category, label, and weight. Signals come from two sources: a URL-only pass and an optional DOM pass performed by the content script. Scores are combined with category-level soft caps so no single category can dominate, and specific dangerous combinations (e.g. password form + brand impersonation) receive an extra multiplier.

Every score is explainable: the popup and banner show the top weighted signals that contributed to the rating. Trusted domains apply a large negative weight and bring the final score to 0.

Tiers:

- `0 – 24` → **Safe**
- `25 – 49` → **Caution**
- `50 – 74` → **Suspicious**
- `75 – 100` → **Dangerous**

## Running locally

Prerequisites: Node.js 18+ and npm.

```bash
cd safebrowse-ai
npm install
npm run build
```

This produces a `dist/` folder containing the built extension.

### Load as an unpacked extension

1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `safebrowse-ai/dist` folder.
4. SafeBrowse AI will appear in your extensions list and its icon will be visible in the toolbar.

Use `npm run dev` for a watch-mode build while developing. After changes, click the refresh icon on the `chrome://extensions` card to reload.

## Permissions

| Permission | Why we need it |
| --- | --- |
| `storage` | Persist your settings, trusted domains, and scan history locally. |
| `activeTab` | Read the URL + title of the currently active tab when you open the popup. |
| `scripting` | Inject the warning overlay when a page is flagged. |
| `tabs` | Observe navigation events so URL-level scanning can run early. |
| `host_permissions: <all_urls>` | Content scanning has to run on every site in order to protect you there. |

## Privacy approach

- All heuristics run locally inside your browser.
- Nothing is sent to any server. There are no analytics in this build.
- Scan history is stored in `chrome.storage.local` on your device and capped at 100 entries. You can export or clear it from the options page.
- External reputation services (Safe Browsing, VirusTotal, PhishTank) are intentionally _not_ enabled in Stage 1. When they are added, they will be gated behind an explicit opt-in.

## Roadmap

**Stage 2 (shipped in v0.2.0)**

- Polished full-page interstitial with friction before bypass ✓
- Richer history UI with search and filters ✓
- Webmail-specific detectors for Gmail / Outlook Web / Yahoo Mail / Proton / Teams Web ✓

**Stage 3**

- Scoring model tuning with opt-in telemetry.
- Richer explanation engine with optional remote LLM-assisted summaries.
- Safe Browsing / VirusTotal / PhishTank connectors (opt-in).
- Caregiver mode, multi-user sync, enterprise admin dashboard, subscription plans.

## Support

- Need help, found a bug, or want to report a false positive? See [SUPPORT.md](./SUPPORT.md).
- Security or privacy issues: please email directly rather than opening a public issue.

## Development notes

- Source is TypeScript end-to-end with `strict: true`.
- Popup and options are React 18 + Vite, bundled via `@crxjs/vite-plugin` so that HMR and the MV3 manifest are wired up correctly.
- Content scripts are vanilla TypeScript + a Shadow DOM overlay — no React inside the page, to keep the footprint small and immune to host-site CSS.
- The risk engine, URL analyser, and explanation engine live in `src/shared` and contain no DOM or extension API calls, so they can be unit tested easily.

## License

Proprietary — SafeBrowse AI (Stage 1 scaffold). Replace with a real license before shipping.
