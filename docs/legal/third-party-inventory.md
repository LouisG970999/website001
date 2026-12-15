# TechSpec Scanner Third-Party Inventory

Last updated: 2026-06-13

Review this inventory against the exact deployed backend and archived iOS build before release.

## Bundled Software

| Component | Purpose | License | Included in |
| --- | --- | --- | --- |
| `@capacitor/core` | Native/web bridge | MIT | Native iOS app |
| `@capacitor/ios` | Capacitor iOS runtime | MIT | Native iOS app |

Fonts (self-hosted in `website/assets/fonts/` and `public/fonts/`, no external requests):

| Font | Purpose | License | Included in |
| --- | --- | --- | --- |
| Archivo (variable) | Headlines | SIL OFL 1.1 (`OFL-Archivo.txt`) | Website, app |
| IBM Plex Sans | Body text | SIL OFL 1.1 (`OFL-IBM-Plex-Sans.txt`) | Website, app |
| JetBrains Mono | Labels and measurements | SIL OFL 1.1 (`OFL-JetBrains-Mono.txt`) | Website, app |

Icons:

| Icon | Source | License | Included in |
| --- | --- | --- | --- |
| Camera (scan tile „Übersicht“) | Lucide 1.92.0 (`lucide-static`), inline SVG | ISC (`docs/legal/LICENSE-Lucide.txt`) | App |

All other app icons are drawn in-house.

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
- Analytics, crash reporting, payments, advertising, attribution, or tracking.
- A different host, AI provider, automation provider, or storage service.

Creative Commons NonCommercial or NoDerivatives material must not be bundled into the commercial app without separate permission.
