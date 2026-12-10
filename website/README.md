# TechSpec Scanner – Website (techspecscanner.com)

Statische Website ohne Build-Schritt, ohne externe Schriften und ohne Cookies. Besucher werden anonym mit GoatCounter gezählt (Code `techspecscanner` in `assets/site.js`, keine Cookies, keine IP-Speicherung).

| Datei | Inhalt |
| --- | --- |
| `index.html` | Startseite |
| `support.html` | Support-URL für den App Store |
| `privacy.html` | Datenschutzerklärung (Privacy-URL für den App Store) |
| `terms.html` | Nutzungsbedingungen |
| `imprint.html` | Impressum (ECG / MedienG) |
| `404.html` | Fehlerseite |
| `assets/` | CSS, JS (nur Mobile-Menü), Logo |

## Lokal ansehen

```
node website/preview-server.js
```

Dann http://localhost:4177/ öffnen.

## Vor der Veröffentlichung

Offene Stellen sind gelb markiert (`<mark class="todo">`). Suchen mit:

```
grep -rn 'class="todo"' website/
```

## Veröffentlichen (Vorschlag: Render Static Site)

1. Render → New → Static Site → dieses Repo, Branch `main`.
2. Build Command: leer lassen. Publish Directory: `website`.
3. Unter Settings → Custom Domains `techspecscanner.com` und `www.techspecscanner.com` eintragen und die angezeigten DNS-Einträge beim Domain-Anbieter setzen.
4. Unter Redirects/Rewrites: Not-Found-Seite `/404.html`.

Die Beta-App (`techspec-scanner-beta`) bleibt davon unberührt.
