# TestFlight-Vorbereitung (Stand 15.12.2026)

Entscheidung 15.12.: Bis der Markttest ausgewertet ist, nur kostenlose Vorarbeit. Apple Developer (99 $/Jahr) erst danach.

## Erledigt (ohne Apple-Konto)
- Bugfixes aus der App-Prüfung (PR #25): neutrale Fehlertexte, geschützter Server-Status, FR/ES-Akzente, HEIC-Meldung, Hinweis bei Nicht-Bauteilen.
- Apple-Regel 5.1.2(i): Der Start-Dialog nennt alle KI-Dienste (Google Gemini, Ausweich: OpenAI, Anthropic, OpenRouter) und fragt ausdrücklich nach Zustimmung. Bestehende Tester bestätigen einmal neu.
- Datensicherung in der iOS-App: Verlauf, Bibliothek, Projekte und Einstellungen werden zusätzlich in Capacitor Preferences gesichert und nach einem Löschen durch iOS wiederhergestellt (`native/native-storage.js`).

## Offen, braucht Apple-Konto oder Geld
| Punkt | Warum | Braucht |
| --- | --- | --- |
| Apple Developer Individual | Pflicht für TestFlight | 99 $/Jahr, Louis |
| Mac mit Xcode (oder Cloud-Mac) | iOS-Build und Upload | Mac oder Mietdienst |
| App Store Connect: App-Eintrag, Datenschutz-Angaben | TestFlight | Apple-Konto |
| Domain techspecscanner.com + support@-Postfach | Support-/Datenschutz-URL, Kontakt | Kauf |
| Render bezahlt, Disk, Region Frankfurt | Server schläft nicht ein, Daten bleiben, EU | Render-Abo |
| App Attest statt Install-ID | Schutz vor Missbrauch des Gratis-Kontingents | Apple-Konto |
| Gemini-Abrechnung aktivieren | EU-Nutzung laut Google-Bedingungen | Google-Billing |

## Offen, Produktentscheidung (Feature-Freeze)
- Apple-Regel 4.2 (reine Web-Hülle): native Kamera, Teilen, Haptik würden die Chance auf Freigabe erhöhen. Für TestFlight intern meist kein Problem, für den App Store ein Risiko.
- Pro-Abo nur per In-App-Kauf möglich.
