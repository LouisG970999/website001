# TechSpec Scanner – Website (techspecscanner.com)

Statische Website ohne Build-Schritt, ohne externe Schriften und ohne Cookies. Besucher werden anonym mit GoatCounter gezählt (Code `techspecscanner` in `assets/site.js`, keine Cookies, keine IP-Speicherung).

| Datei | Inhalt |
| --- | --- |
| `index.html` | Startseite (Englisch; deutsche Browser werden beim ersten Aufruf von außen auf `/de/` geleitet): Hero mit Handy, Laufband, Karten zu den Unterseiten |
| `features.html`, `how-it-works.html`, `beta.html` | Unterseiten Funktionen, Ablauf (vier Schritte), Beta testen |
| `support.html` | Support-URL für den App Store |
| `privacy.html` | Datenschutzerklärung (Privacy-URL für den App Store) |
| `terms.html` | Nutzungsbedingungen |
| `imprint.html` | Impressum (ECG / MedienG) |
| `404.html` | Fehlerseite |
| `de/` | Deutsche Fassung: `index.html`, `funktionen.html`, `ablauf.html`, `beta.html`, `support.html`, `datenschutz.html`, `nutzungsbedingungen.html`, `impressum.html`, `404.html` (die englische 404 leitet `/de/…` dorthin um) |
| `assets/` | CSS, JS (`motion.css/.js` = Scan-Ablauf, Schritt-Bilder, Kachel-Grafiken, Menü, Unterseiten; `fx-licht.js` = WebGL-Lichtlinien hinter den dunklen Abschnitten, pausiert wenn unsichtbar, Standbild bei „weniger Bewegung“), Logo, Favicons (abgerundet), Hintergrundbilder `bg-*.svg` + `hero-lines.svg` (eigene Grafiken) |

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

## Zwei Sprachen

Jede Seite gibt es auf Englisch (Wurzel) und Deutsch (`/de/`). Der Umschalter in Kopfzeile und Fußzeile führt immer zur gleichen Seite in der anderen Sprache. Bei Änderungen an Rechtstexten immer beide Fassungen anpassen; bei den Nutzungsbedingungen gilt die deutsche Fassung.

## Hero-Bild der Startseite

`assets/img/hero-glass-render.jpg` ist eine eigene 3D-Szene (three.js), Quelle: `docs/website/hero-scene.html` im Repo (liegt außerhalb von `website/`, wird also nicht ausgeliefert; braucht `three` aus npm). Neu rendern: Datei lokal mit `three` im Ordner `node_modules` öffnen, mit `?w=2400&h=1500&spot=1400&em=0.85` aufrufen und als JPEG speichern. Darüber liegen die animierten Lichtimpulse aus `assets/hero-pulses.svg`.

## Suchmaschinen (Google)

- `sitemap.xml` listet alle 16 Seiten mit ihrer Sprachfassung, `robots.txt` verweist darauf.
- Jede Seite hat `canonical`, `hreflang` (en, de, x-default) und `og:url` mit **absoluter** Adresse. Aktuell ist das `https://techspec-scanner-website.onrender.com`.
- Nach dem Domain-Kauf alle Vorkommen auf einmal ersetzen und danach die Sitemap in der Google Search Console einreichen:

```
grep -rl 'techspec-scanner-website.onrender.com' website/ | xargs sed -i 's#https://techspec-scanner-website.onrender.com#https://techspecscanner.com#g'
```
