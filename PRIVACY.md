# Privacy Policy — SafeBrowse AI

_Last updated: April 16, 2026_

SafeBrowse AI is a Chrome extension designed to protect users from phishing, scams, and online fraud. Privacy is not an add-on for this project — it is the entire reason the product is built the way it is. This document explains, in plain English, exactly what SafeBrowse AI does and does not do with your data.

## Summary

**SafeBrowse AI does not collect, transmit, sell, or share any personal data. All analysis happens locally inside your browser. There is no account, no server, no analytics, and no tracking.**

If you uninstall the extension, every piece of data it stored about you is removed with it.

## What SafeBrowse AI processes (and where it stays)

To decide whether the page you're on is risky, SafeBrowse AI looks at:

- The URL of the current page (hostname, path, protocol).
- The visible text and form structure of the current page (to detect password fields, urgency language, fake support numbers, brand impersonation, and similar scam signals).
- In webmail UIs (Gmail, Outlook Web, Yahoo Mail, Proton Mail, Microsoft Teams Web), the currently-open email's sender and body, in order to detect common scams such as boss pretexts, gift-card requests, and sender display-name spoofing.

All of this inspection happens **inside your browser**. None of it is transmitted to SafeBrowse AI, Anthropic, Google, or any third party. There is no backend server.

## What is stored on your device

SafeBrowse AI uses `chrome.storage.local` to keep:

- Your settings (for example: Senior Mode, whether to auto-scan, whether to show the warning banner, whether to block dangerous pages).
- The list of domains you've marked as trusted.
- A local scan history, capped at 100 entries, so you can review what SafeBrowse AI has flagged.

This storage lives only on your device. You can clear it at any time from the Options page, or simply by uninstalling the extension.

## What SafeBrowse AI does **not** do

- It does not collect any personally identifiable information.
- It does not collect health, financial, or authentication information.
- It does not read or transmit your browsing history anywhere.
- It does not use remote code.
- It does not contain any third-party analytics, advertising SDKs, or telemetry.
- It does not sell or share your data with third parties.
- It does not use your data to determine creditworthiness or for lending.
- It does not profile you.

## External services

The current version of SafeBrowse AI does **not** contact any external service. It ships with no API keys, no server endpoints, and no network calls of its own.

If a future version ever adds an optional external reputation lookup (for example, Google Safe Browsing or VirusTotal), that feature will be **strictly opt-in**, disabled by default, and this privacy policy will be updated to describe exactly what is sent, where, and why — before the feature is released.

## Permissions explained

- **`storage`** — to save your settings and scan history locally, as described above.
- **`activeTab`** — to read the URL and title of the page you are currently on when you open the popup.
- **`scripting`** — to inject the in-page warning banner and full-page interstitial when a page is flagged.
- **`tabs`** — to observe navigation events so SafeBrowse AI can run early URL checks before you interact with a page.
- **Host permission `<all_urls>`** — because phishing and scam pages can live on any domain, SafeBrowse AI has to be able to inspect the page you are actually on. All inspection stays local.

## Children

SafeBrowse AI is intended for general use and does not knowingly collect information from anyone, including children under the age of 13.

## Changes to this policy

If this policy changes, the "Last updated" date at the top will be updated and a summary of the change will appear in the commit history of the public GitHub repository at https://github.com/seal2866-del/safebrowse-ai.

## Contact

For questions about this privacy policy, please open an issue in the GitHub repository or email the address listed on the support page:

- Support: https://github.com/seal2866-del/safebrowse-ai/blob/main/SUPPORT.md
- Issues: https://github.com/seal2866-del/safebrowse-ai/issues
