# TechSpec Scanner Third-Party Inventory

Last updated: 2026-06-13

Review this inventory against the exact deployed backend and archived iOS build before release.

## Bundled Software

| Component | Purpose | License | Included in |
| --- | --- | --- | --- |
| `@capacitor/core` | Native/web bridge | MIT | Native iOS app |
| `@capacitor/ios` | Capacitor iOS runtime | MIT | Native iOS app |

Website fonts (self-hosted in `website/assets/fonts/`, no external requests):

| Font | Purpose | License | Included in |
| --- | --- | --- | --- |
| Archivo (variable) | Website headlines | SIL OFL 1.1 (`OFL-Archivo.txt`) | Website |
| IBM Plex Sans | Website body text | SIL OFL 1.1 (`OFL-IBM-Plex-Sans.txt`) | Website |
| JetBrains Mono | Website labels and measurements | SIL OFL 1.1 (`OFL-JetBrains-Mono.txt`) | Website |

Official source and license:

- https://github.com/ionic-team/capacitor
- https://github.com/ionic-team/capacitor/blob/main/LICENSE

The repository root currently uses Node.js built-in modules and declares no third-party runtime npm packages.

## External Services

| Service | Purpose | Data involved |
| --- | --- | --- |
| Google Gemini / Google Cloud | AI component analysis | User-selected images, notes, measurements, scan context |
| Render | Current beta hosting | Requests, operational logs, anonymous usage records, feedback |
| n8n or another workflow provider | Optional feedback automation | Feedback data only when explicitly configured |
| Google Sheets / Apps Script | Feedback backup (webhook, 180-day auto-delete) | Feedback entries incl. optional contact, install ID, user agent |
| GoatCounter (EU, Hetzner DE/FI) | Anonymous page-view count on the public website only | Page path, referrer, title, screen size; no cookies, no stored IP |
| Apple platform and App Store Connect | iOS packaging, distribution, system capabilities | Build metadata and platform-level operational data |

## Review Triggers

Update the public notices and this inventory when adding:

- Any npm, Swift Package Manager, CocoaPods, or binary dependency.
- Fonts, stock images, datasets, icons, sample CAD files, or third-party screenshots.
- Analytics in the app, crash reporting, payments, advertising, attribution, or tracking.
- A different host, AI provider, automation provider, or storage service.

Creative Commons NonCommercial or NoDerivatives material must not be bundled into the commercial app without separate permission.
