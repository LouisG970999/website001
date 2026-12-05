# TechSpec Scanner iOS Privacy Manifest Handoff

Last updated: 2026-06-13

This is an engineering preparation aid, not legal advice. The declaration must be checked against the exact Xcode archive and current Apple definitions before submission.

Official Apple references:

- Privacy manifest files: https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
- App privacy details: https://developer.apple.com/app-store/app-privacy-details/
- Describing data use: https://developer.apple.com/documentation/bundleresources/describing-data-use-in-privacy-manifests

The data type and purpose identifiers in the generated manifest were checked against Apple's official reference on 2026-06-13.

## Files

- `native/privacy-declaration.json`: readable source of truth for the current native privacy declaration.
- `native/PrivacyInfo.xcprivacy`: generated Apple privacy manifest.
- `native/scripts/generate-privacy-manifest.js`: deterministic generator and validation.
- `docs/release/app-store-privacy-worksheet.md`: broader App Store Connect questionnaire guidance.

Regenerate and audit from the repository root:

```powershell
npm run native:privacy
npm run native:audit
```

## Current Declaration

- Tracking: No.
- Tracking domains: None.
- Anonymous installation ID: App functionality, not linked, not tracking.
- Product interaction / scan counters: App functionality, not linked, not tracking.
- Optional support email: App functionality, linked when provided, not tracking.
- Optional customer-support feedback: App functionality, linked when provided with an email, not tracking.
- Required-reason APIs: none declared by TechSpec Scanner source at this stage.

## Scan Photos

Component photos and context are transmitted only when the user starts analysis. The TechSpec Scanner backend processes uploads in memory and does not retain a permanent photo library. App Store Connect privacy answers must still describe this processing according to Apple's current collection definition and the exact Google Gemini configuration.

## Mac / Xcode Steps

After `npm run ios:add`:

1. Add `native/PrivacyInfo.xcprivacy` to the `App` target in Xcode.
2. Confirm **Target Membership** includes `App`.
3. Run Xcode's privacy report for the archived build.
4. Review privacy manifests supplied by Capacitor and every other dependency.
5. If Xcode reports required-reason API use, add only Apple-approved reasons that accurately describe the final implementation.
6. Compare the archive report, this manifest, App Store Connect privacy answers, and the public privacy policy.

Do not submit when those four sources disagree.

A privacy manifest does not replace the App Store Connect privacy questionnaire.

## Re-Review Triggers

Repeat the privacy review when adding:

- Accounts, cloud synchronization, subscriptions, payments, or analytics.
- Crash reporting, advertising, tracking, or attribution SDKs.
- Image retention or server-side scan history.
- A production n8n workflow or another feedback processor.
- New Capacitor plugins or other native dependencies.
