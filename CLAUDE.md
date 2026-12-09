# TechSpec Scanner – Arbeitsanweisungen

App, die mechanische Bauteile anhand von Smartphone-Fotos identifiziert. Node-Server (`server.js`) ruft Google Gemini serverseitig auf; Web-App in `public/`; iOS-Verpackung mit Capacitor in `native/`.

## Zusammenarbeit
- Mit Louis auf Deutsch, einfach, kurz und fortlaufend über den Stand informieren.
- Sinnvolle lokale Entwicklungsarbeit ist freigegeben. Produkt-, Veröffentlichungs-, Konto- und Rechtsentscheidungen mit Louis abstimmen.
- Fokus: Veröffentlichung und erstes TestFlight unter Apple Developer **Individual**. Seit 17.8.2026 Feature-Freeze: nur Bugfixes, Stabilität, Datenschutz, Rechtsseiten, Release-Arbeit. Größere Produktänderungen für später vormerken.

## Betrieb
- Die Beta läuft auf Render (`techspec-scanner-beta`, Branch `main`) und wird von Testern benutzt. Ein Push auf `main` kann ein Deployment auslösen: vorher Auswirkung benennen und Louis' Freigabe einholen.
- Geheimnisse nur in `.env` bzw. Render Environment, nie im Repo oder Frontend. Gemini-Schlüssel bleibt im Backend. `BETA_ACCESS_CODE` und `FEEDBACK_ADMIN_CODE` sind getrennt.
- KI-Ergebnisse mit Evidenz, Unsicherheit und Prüfanleitung darstellen. Beispielmaße sind keine Freigabe für reale Bauteile.

## Feste Entscheidungen
- App-Name `TechSpec Scanner`, Kontakt `support@techspecscanner.com`, Bundle-ID `com.techspecscanner.app`, kostenlose TestFlight-Beta.
- App, Code, Logo, Marke und Store-Material: „All rights reserved“. `CC BY-NC-ND 4.0` nur für separat gekennzeichnete Schuldokumentation.
- Einstieg für Release-Stand: `release-metadata.json` und `docs/release/release-roadmap.md`.

## Ordnerstruktur
| Ordner | Inhalt |
| --- | --- |
| `server.js`, `public/` | Backend und Web-App (Render startet mit `npm start`) |
| `native/` | Capacitor/iOS; `native/www/` wird generiert |
| `scripts/` | Release-Audit, Smoke-Test, Startskript für Windows |
| `assets/` | Logo (`brand/`) und Screenshots (`screenshots/`) |
| `docs/release/` | App Store, TestFlight, Apple-Konto, Roadmap, Freeze |
| `docs/ios/` | iOS-Verpackung und Privacy Manifest |
| `docs/operations/` | Deployment, Hosting, Feedback-Betrieb, n8n, Monitor |
| `docs/legal/` | Datenschutzentwurf, Drittanbieter-Inventar |
| `docs/website/`, `website/` | Brief und öffentliche Website techspecscanner.com (statisch, siehe `website/README.md`) |

## Prüfen vor jedem Commit
`npm run release:audit`, `npm run native:audit`, `npm run smoke`.
