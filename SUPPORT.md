# Support — SafeBrowse AI

Thanks for using SafeBrowse AI. This page explains how to get help, report a false positive, and request a feature.

> **Quick tip:** SafeBrowse AI runs entirely in your browser. Nothing you do here is logged or sent to a server.

## SafeBrowse AI flagged a site it shouldn't have (false positive)

SafeBrowse AI uses heuristics, so false positives happen — especially on small regional banks, corporate intranets, and niche services.

If you trust the site:

1. Open the extension popup.
2. Click the **Settings** gear (or open the Options page).
3. Under **Trusted domains**, add the domain (e.g. `example.com`) and click **Add**.

That domain will be treated as safe on every future visit.

If you think we should stop flagging it for *everyone*, please open an issue (see below) with:

- The URL (or at least the domain)
- The risk level SafeBrowse AI showed
- The "Why this rating?" reasons listed in the popup

## SafeBrowse AI missed a scam

If a site you consider dangerous was rated **Safe** or **Caution**, please open an issue with:

- The URL (or domain)
- What the site was trying to do (fake login, gift-card ask, crypto drain, etc.)
- The risk level you saw in the popup

This feedback helps us tune the detection rules.

## Report a bug

Please open an issue here:

**https://github.com/&lt;your-github-username&gt;/safebrowse-ai/issues/new**

Include:

- Chrome version (from `chrome://version`)
- SafeBrowse AI version (shown at the bottom of the Options page)
- Steps to reproduce, what you expected, what actually happened
- Screenshot if possible (please redact anything sensitive)

## Request a feature

Feature requests also go in GitHub Issues. Concrete use cases are much more useful than abstract wishes — for example, "I'd like to share trusted domains across two computers" tells us more than "add sync."

## Security issues

If you find a **privacy or security vulnerability**, please do **not** open a public issue. Email:

**&lt;your-contact-email&gt;**

with the details. I aim to acknowledge within 3 business days and fix confirmed issues as quickly as possible.

## Response times

SafeBrowse AI is maintained by a small team. Most issues get a response within a few days; complex ones may take longer. Thank you for being patient.

## Frequently asked questions

**Does SafeBrowse AI send my browsing history anywhere?**
No. All scanning happens locally in your browser. There is no server, no analytics, and no account.

**Does it work in incognito mode?**
Yes, if you opt in. Go to `chrome://extensions`, click **Details** on SafeBrowse AI, then turn on **Allow in incognito**.

**How do I completely uninstall it?**
Right-click the SafeBrowse AI icon in the toolbar and choose **Remove from Chrome**. All local settings and scan history are removed with the extension.
