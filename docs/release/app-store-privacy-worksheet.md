# TechSpec Scanner App Store Privacy Worksheet

Last updated: 2026-08-17

This worksheet is an engineering aid, not legal advice. Answer App Store Connect from the behavior of the exact submitted build and re-check Apple's current definitions before submission.

## Current Build Summary

- A generated `PrivacyInfo.xcprivacy` template and machine-readable declaration are maintained in `native/`.
- No TechSpec Scanner user account.
- No advertising SDK.
- No cross-app or cross-site tracking.
- No contact, location, microphone, health, financial, or payment data.
- Component photos and context are sent to the TechSpec Scanner backend and Google Gemini only when the user starts analysis.
- Scan history, known parts, reports, preferences, and test records are primarily stored locally on the device.
- Anonymous installation ID and scan counters are used for service limits and abuse prevention.
- Optional beta feedback can contain a contact email and user-written message.
- Hosted beta feedback is automatically removed after 180 days.
- Anonymous per-installation usage records are removed after 90 days of inactivity.
- Uploaded scan images are not stored as a permanent photo library by the TechSpec Scanner backend.

## Likely App Store Connect Disclosures

App Store Connect asks whether the app or third-party partners collect data. For the current TechSpec Scanner build, the conservative answer is expected to be yes because user-selected photos/context are processed through the backend and Google Gemini, and the backend uses usage counters and an anonymous installation ID.

### User Content

Data:

- Photos or videos: component photos selected for analysis.
- Other user content: notes, measurements, project labels, corrections, reports, and feedback text.

Purposes:

- App Functionality.
- Product Personalization only if saved local records are considered personalized behavior in the submitted build.
- Analytics or Product Improvement only for feedback/evaluation data actually used for improvement.

Linked to identity:

- Usually no for scans in the current no-account build.
- Feedback can become linked when the user voluntarily provides an email address.

Tracking:

- No.

### Identifiers

Data:

- Anonymous installation ID used for per-install limits.

Purposes:

- App Functionality.
- Fraud Prevention, Security, and Compliance.

Linked to identity:

- No, unless later combined with an account, payment, or other identifying record.

Tracking:

- No.

### Usage Data

Data:

- Daily/monthly scan counts, request-limit events, selected model/source counters.

Purposes:

- App Functionality.
- Analytics if aggregated usage is used to improve the product.

Linked to identity:

- No for the current no-account build.

Tracking:

- No.

### Diagnostics

Data:

- Request failures and hosting/server logs needed to operate and secure the service.

Purposes:

- App Functionality.
- Analytics or Product Improvement only if diagnostic data is used for those purposes.

Linked to identity:

- Normally no in the current build, but verify the final hosting/logging configuration.

Tracking:

- No.

### Contact Info

Data:

- Email address only when voluntarily entered in beta feedback or sent to support.

Purposes:

- App Functionality and Developer Communications.

Linked to identity:

- Yes when provided.

Tracking:

- No.

## Third Parties To Declare Internally

- Google Gemini / Google Cloud: AI analysis of submitted images and context.
- OpenAI, Anthropic, OpenRouter: only if configured as fallback (AI_FALLBACK_PROVIDERS) and Gemini is unavailable.
- Render or the final hosting provider: backend hosting and operational logs.
- n8n or another workflow provider only if the feedback webhook is enabled in production.

Each third party's current terms, retention behavior, and data-processing settings must be reviewed before release.

## User-Facing URLs

- Support: `https://techspec-scanner-beta.onrender.com/support/`
- Privacy: `https://techspec-scanner-beta.onrender.com/support/privacy.html`
- Privacy choices: `https://techspec-scanner-beta.onrender.com/support/privacy-choices.html`
- Terms: `https://techspec-scanner-beta.onrender.com/support/terms.html`
- Legal: `https://techspec-scanner-beta.onrender.com/support/legal.html`
- Third-party notices: `https://techspec-scanner-beta.onrender.com/support/notices.html`
- Contact: `support@techspecscanner.com`

Replace the Render beta URLs with the final domain before the public App Store release.

## Final Verification Questions

- Confirm Google Gemini's current retention and data-use terms for the exact production API configuration.
- Are server logs configured to record IP addresses or request bodies?
- Is feedback automation enabled in the submitted environment?
- Is crash reporting or analytics added to the native iOS build?
- Are accounts, subscriptions, or cloud sync present?
- If feedback automation is enabled, is deletion also configured for copies held by that provider?
- Does the privacy policy describe every affirmative answer above?

Any change to accounts, payments, analytics, advertising, cloud sync, image retention, or support tooling requires another privacy review.

The native privacy manifest does not replace App Store Connect privacy answers. On the Mac, compare both with Xcode's privacy report for the exact archived build.

## App Store Connect Draft Answer Summary

Use this only as a draft checklist. Confirm in App Store Connect against the final archived build.

| Category | Data type | Collected? | Linked? | Tracking? | Main purpose |
| --- | --- | --- | --- | --- | --- |
| User Content | Photos or Videos | Yes | Usually no | No | App Functionality |
| User Content | Other User Content | Yes | Usually no | No | App Functionality |
| Identifiers | Device ID | Yes | No | No | App Functionality, Fraud Prevention/Security |
| Usage Data | Product Interaction | Yes | No | No | App Functionality, Product Improvement |
| Contact Info | Email Address | Optional | Yes if provided | No | Developer Communications, App Functionality |
| Diagnostics | Crash or performance data | Host-dependent | Usually no | No | App Functionality, Product Improvement |

Do not declare tracking unless advertising, cross-app/site tracking, or tracking identifiers are deliberately added later.
