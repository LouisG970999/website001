# TechSpec Scanner Publisher Identity Decision

Last updated: 2026-09-03

This document keeps the App Store seller/publisher decision separate from product design.

## Current Decision

Status: individual enrollment selected for the first TestFlight path.

The app brand is `TechSpec Scanner`, but the App Store seller name depends on the Apple Developer Program enrollment:

- Individual enrollment: personal legal name appears as seller.
- Organization enrollment: legal entity name appears as seller.

## Product Identity

These are already chosen:

- App name: TechSpec Scanner
- Bundle ID: `com.techspecscanner.app`
- Support email: `support@techspecscanner.com`
- Brand/logo: TechSpec Scanner icon and word mark
- Source and app assets: all rights reserved

These are not yet final:

- Legal publisher name.
- App Store seller name.
- Whether the first public App Store release remains personal or later moves to a company.
- Final public domain.

## Decision Options

### Personal First Release

Use if:

- You want to move quickly to TestFlight.
- You accept that your personal legal name may appear publicly.
- The app is still a student/personal startup project.

Record:

```json
"publisher": {
  "displayName": "TechSpec Scanner",
  "legalNameConfirmed": true,
  "enrollmentType": "individual",
  "sellerNameConfirmed": true
}
```

Only mark confirmed after you are sure the public seller name is acceptable.

### Organization First Release

Use if:

- TechSpec Scanner should look like a company product from day one.
- A legal entity exists or will exist before enrollment.
- The organization has or can obtain a D-U-N-S Number.
- The organization has a public website and domain email.

Record:

```json
"publisher": {
  "displayName": "TechSpec Scanner",
  "legalNameConfirmed": true,
  "enrollmentType": "organization",
  "sellerNameConfirmed": true
}
```

Only mark confirmed after the legal entity name and Apple seller name are known.

## App Store Copy Rule

Until the legal publisher is confirmed:

- Use `TechSpec Scanner` as brand/app name.
- Do not claim `TechSpec Scanner GmbH`, `TechSpec Scanner LLC`, or another company name unless it exists legally.
- Do not put school names, teacher names, or third-party company names in seller/publisher fields unless they are legally responsible for publication.

## Commercial Rights Rule

The commercial app should include only assets you own, created yourself, generated for the project with usable rights, or have explicit permission to use.

Do not include Creative Commons NonCommercial or NoDerivatives material in:

- App UI.
- App icon or logo.
- Source code.
- App Store screenshots.
- Paid marketing material.
- Sample data bundled into the app.

Separate school documentation may use `CC BY-NC-ND 4.0`, but that should stay outside the commercial app package.

## Next Action

Before App Store Connect setup:

- Complete Apple Developer Program individual enrollment.
- Confirm the personal seller name shown by Apple is acceptable.
- Keep using `TechSpec Scanner` as the app brand and product name.

Then update `release-metadata.json` and create the App Store Connect app record.
