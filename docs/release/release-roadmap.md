# TechSpec Scanner Release Roadmap

Last updated: 2026-09-03

This roadmap keeps the project focused on the shortest responsible path from hosted beta to App Store publication.

## Current Position

TechSpec Scanner is in private beta freeze and the Apple Developer enrollment route is selected as individual.

The hosted web beta can continue running for testers, but new product ideas should not be mixed into the first TestFlight build unless they fix a release blocker.

## Phase 1: Freeze The Beta

Goal: preserve a stable testable product while preparing the native release.

Allowed work:

- Bug fixes.
- Stability and error handling.
- Mobile layout fixes.
- Accessibility improvements.
- Privacy, legal, App Store, and TestFlight documentation.
- Release automation and audit checks.

Deferred work:

- Accounts.
- Paid plans or scan packs.
- Cloud sync.
- Large navigation redesigns.
- Major new AI workflows.

Exit criteria:

- Local release audit has zero failures.
- Hosted release audit has zero failures.
- Critical tester issues are either fixed or deliberately deferred.
- No known secret is present in frontend/native files.

## Phase 2: App Store Connect Setup

Goal: create the Apple-side records needed for TestFlight.

Required:

- Apple Developer Program membership through individual enrollment.
- Confirmed personal seller name in App Store Connect.
- App Store Connect app record.
- Bundle ID `com.techspecscanner.app`, unless deliberately changed before creating the record.
- Support URL.
- Privacy policy URL.
- App Store listing copy.
- TestFlight beta description and what-to-test notes.
- App privacy answers based on the final native build.

Use `docs/release/app-store-connect-setup.md`.

Copy-paste fields are prepared in `docs/release/app-store-connect-field-packet.md`.

## Phase 3: Native iOS Build

Goal: create the first real iPhone build.

Required:

- Mac with stable Xcode.
- Capacitor iOS project generated from `native/`.
- `PrivacyInfo.xcprivacy` included in the app target.
- Camera and photo-library permission strings.
- Signing team configured.
- Physical iPhone test.

Use:

- `docs/ios/ios-packaging-handoff.md`
- `docs/ios/ios-privacy-manifest-handoff.md`
- `native/MAC_HANDOFF.md`

## Phase 4: TestFlight

Goal: test the native app with a small group before App Store review.

Required:

- Archive uploaded to App Store Connect.
- Internal TestFlight testing.
- External TestFlight beta review if external testers are used.
- Testers receive clear instructions and safety/privacy warning.
- Feedback is reviewed and triaged.

Use `docs/release/testflight-submission-packet.md`.

## Phase 5: App Store Submission

Goal: submit only after the native beta is stable.

Required:

- Final screenshots from the native build.
- Final legal publisher identity.
- Final privacy labels.
- Final support, privacy, terms, legal, and notices URLs.
- Billing/quota plan confirmed.
- Release audit warnings consciously reviewed.

Use:

- `docs/release/app-store-submission-checklist.md`
- `docs/release/app-store-screenshot-plan.md`
- `docs/release/app-store-privacy-worksheet.md`

## Practical Rule

Until the first TestFlight build is uploaded, every task should answer one question:

Will this make the first native beta easier to approve, test, understand, or trust?
