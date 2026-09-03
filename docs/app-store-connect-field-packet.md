# TechSpec Scanner App Store Connect Field Packet

Last updated: 2026-09-03

Use this as the copy-paste packet when creating the first App Store Connect app record. Re-check every value before clicking Create or Save.

Official Apple references checked on 2026-08-17:

- Add a new app: https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app
- App information reference: https://developer.apple.com/help/app-store-connect/reference/app-information/app-information
- Manage app privacy: https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy

## New App Dialog

Prerequisite: Apple Developer Program individual membership must be active first. Confirm that the personal seller name displayed by Apple is acceptable before creating the app record.

| Field | Value |
| --- | --- |
| Platform | iOS |
| Name | TechSpec Scanner |
| Primary language | English |
| Bundle ID | `com.techspecscanner.app` |
| SKU | `techspec-scanner-ios` |
| User Access | Full Access, unless a team needs Limited Access |

Apple requires the app record before uploading a build. The bundle ID must match Xcode and cannot be changed after a build is uploaded. The SKU is internal, not visible to users, and cannot be changed after the app is created.

## App Information

| Field | Value |
| --- | --- |
| Subtitle | Identify Mechanical Parts |
| Primary Category | Productivity |
| Secondary Category | Utilities |
| Privacy Policy URL | `https://techspec-scanner-beta.onrender.com/support/privacy.html` |
| Privacy Choices URL | `https://techspec-scanner-beta.onrender.com/support/privacy-choices.html` |
| Content Rights | Yes, TechSpec Scanner has the rights to the included app, brand, logo, website copy, and sample media |
| License Agreement | Standard Apple EULA for first TestFlight build |
| Made for Kids | No |
| Regulated Medical Device | No |

Replace Render beta URLs with the final domain before public App Store release.

## Version Information

| Field | Value |
| --- | --- |
| Version Number | `1.0.0` |
| Copyright | `Copyright 2026 TechSpec Scanner. All rights reserved.` |
| Support URL | `https://techspec-scanner-beta.onrender.com/support/` |
| Marketing URL | Leave empty for first TestFlight build, or use final website if ready |
| Promotional Text | Identify mechanical components from photos, add measurements and technician notes, then export structured reports for review. |
| Keywords | `engineering,maintenance,bearing,fastener,machinery,workshop,technical,report,measurement,inventory` |

## Description

```text
TechSpec Scanner helps technicians, students, makers, and engineers document and identify mechanical components from workshop photos.

Take or upload component images, add context notes and measurements, and receive a structured AI-assisted result with likely component type, visible features, material clues, possible standards or part numbers, uncertainty warnings, and recommended checks.

Built for practical technical work, TechSpec Scanner supports guided multi-photo scans for overview, markings, side view, and scale references. Results can be edited, evaluated, saved as known parts, matched against a local library, and exported as reports.

Key features:

- Guided component scanning from iPhone camera photos
- AI-assisted mechanical part identification
- Specialist scan modes for fasteners, bearings, gears, shafts, fluid power parts, sensors, seals, springs, brackets, conveyor parts, and linear guides
- Manual measurements and context notes
- Editable scan results with verification status
- Known-parts library and local matching
- Reports with JSON, CSV test log, and PDF export
- Evaluation workflow to mark results as correct, partly correct, or wrong
- Usage controls designed to protect API costs

Important: TechSpec Scanner provides AI-assisted technical suggestions, not certified engineering verification. Always confirm results using physical measurements, markings, manufacturer documentation, and professional judgment before using them for safety-critical, purchasing, repair, or design decisions.
```

## App Review Notes

```text
TechSpec Scanner sends user-selected mechanical component photos and scan context to a backend service only when the user starts analysis. The backend stores the Google Gemini API key as a server environment variable and forwards scan requests to Google Gemini. The API key is not included in the frontend or native app.

No account is required in the current build. If beta access is enabled, use the beta access code provided in this private App Review information field.

AI results are suggestions only. The app shows confidence, uncertainty, missing evidence, and verification guidance. Users are told to verify with physical measurements, markings, manufacturer documentation, and professional judgment.
```

## TestFlight Beta Information

Beta app description:

```text
TechSpec Scanner is an AI-assisted tool for documenting and identifying mechanical components from photos. Testers can scan parts, review suggested identification details, export reports, and send feedback about accuracy, usability, and unclear results.
```

What to test:

```text
Please scan 2-3 mechanical components, including one easy part and one difficult or poorly marked part. Check whether the component name, material clues, confidence, visible features, uncertainty, and recommended next photo are understandable. Send feedback from the result screen or beta feedback page.
```

## Privacy Data Types To Prepare

Final answers must be checked against the exact archived native build.

Current likely data types:

- Photos or videos: component photos selected by the user for AI analysis.
- Other user content: notes, measurements, project labels, corrections, reports, feedback text.
- Device ID: anonymous installation ID used for per-device limits.
- Product interaction: scan counts, usage counters, rate-limit events.
- Email address: only if voluntarily entered in feedback or support.
- Diagnostics: operational errors and server logs, if retained by the production host.

Tracking: No.

No current collection:

- Location.
- Contacts.
- Microphone audio.
- Health or fitness.
- Financial or payment information.
- Advertising ID.
- Third-party advertising data.

## Stop Before Creating The App Record If

- Individual Apple Developer membership is not active yet.
- The displayed personal seller name would be wrong for the first TestFlight or public release.
- The bundle ID should still change.
- You cannot access `support@techspecscanner.com`.
- The current privacy/support/legal URLs are unreachable.
