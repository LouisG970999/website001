# TechSpec Scanner App Store Connect Setup

Last updated: 2026-09-03

This guide is for the Apple-side setup before the first TestFlight upload.

Official Apple references checked on 2026-08-17:

- Add a new app: https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app
- App information reference: https://developer.apple.com/help/app-store-connect/reference/app-information/app-information
- Manage app privacy: https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy

Use `docs/release/app-store-connect-field-packet.md` for the actual values to copy into App Store Connect.

## Before Starting

Confirm:

- Apple Developer Program membership is active.
- Individual enrollment is selected for the first TestFlight path.
- You have confirmed the personal seller name Apple displays is acceptable.
- You have read `docs/release/apple-developer-enrollment.md`.
- You have read `docs/release/publisher-identity-decision.md`.
- The bundle identifier is final.
- The support email is active: `support@techspecscanner.com`.
- The public URLs are reachable over HTTPS.

## App Record

Create a new app in App Store Connect with:

- Platform: iOS
- Name: TechSpec Scanner
- Primary language: English
- Bundle ID: `com.techspecscanner.app`
- SKU: `techspec-scanner-ios`
- User Access: Full Access, unless a team requires a narrower setting

Do not create multiple app records while experimenting. The bundle ID and app record should stay stable.

Apple requires this app record before a build can be uploaded. The Account Holder must also have accepted the latest Apple agreement before creating the app.

## App Information

Use:

- Subtitle: Identify Mechanical Parts
- Primary category: Productivity
- Secondary category: Utilities
- Content rights: TechSpec Scanner owns or has rights to the included app, logo, screenshots, website copy, and sample media.
- Privacy Policy URL: `https://techspec-scanner-beta.onrender.com/support/privacy.html`
- User Privacy Choices URL: `https://techspec-scanner-beta.onrender.com/support/privacy-choices.html`

If any school documentation is licensed separately under Creative Commons, keep that outside the commercial app package and App Store screenshots.

The bundle ID must match the final Xcode project. The SKU cannot be changed after app creation, and the bundle ID cannot be changed after a build is uploaded.

## Pricing And Availability

Recommended first TestFlight position:

- Public App Store release: not submitted yet.
- TestFlight: free beta testing only.
- Paid plans: do not configure for the first beta build.

Decide pricing only after scan volume and Gemini costs are measured.

## App Privacy

Use `docs/release/app-store-privacy-worksheet.md` and the final Xcode privacy report.

Likely current position:

- Tracking: No.
- Data is used for app functionality, security/cost control, support, and product improvement.
- Photos and context are user-selected and processed only when the user starts analysis.
- Optional feedback email is linked to the user only if the tester enters it.
- No contacts, location, microphone, advertising ID, or third-party ads.

Do not complete App Store privacy answers from memory. Re-check them against the final native archive.

## TestFlight Information

Use `docs/release/testflight-submission-packet.md`.

Include:

- Beta app description.
- What to test.
- Support email.
- Review notes explaining Gemini backend architecture.
- Beta access instructions if the access code remains enabled.

## Review Access

If `BETA_ACCESS_CODE` remains enabled for the native TestFlight build, provide Apple with:

- The beta access code in the private review information field.
- A short note that no account is required.
- Clear steps: launch app, enter beta code, scan a sample component or use a non-confidential photo.

Never put the beta access code in public screenshots, public app description, or website copy.

## Screenshots

Use `docs/release/app-store-screenshot-plan.md`.

Do not upload screenshots until:

- The native build is created.
- Production mode is active.
- Developer tools are hidden.
- Text does not truncate on iPhone-sized screens.
- No confidential image, beta code, API key, install ID, or admin screen is visible.

## Stop Conditions

Pause App Store Connect setup if:

- The legal publisher identity is still unclear.
- Individual Apple Developer membership is not active yet.
- The personal seller name displayed by Apple is not acceptable for the first beta/public path.
- The app has no final support/privacy URLs.
- The native build has not been tested on a physical iPhone.
- App privacy answers cannot be justified from the actual build.
- Any included asset has unclear commercial rights.
