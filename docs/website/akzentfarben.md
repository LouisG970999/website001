# Akzentfarben der Website

Blau (`--accent #165dff`) bleibt immer die Hauptfarbe. Dazu gibt es einen zweiten Akzent für Knöpfe, Beta-Kapsel, das hervorgehobene Wort im Hero, Kärtchen-Rand, Laufband-Sterne, Kachel-Ecken sowie aktive Schritt-Nummer und Fortschrittslinie auf der Seite „Ablauf“, Lichtlinien-Akzent (`assets/fx-licht.js`).

| Variante | Farbe | Hover | Text auf Dunkel | Knopfschrift | Kontrast Knopf |
| --- | --- | --- | --- | --- | --- |
| **Signalgelb (aktiv seit 17.12.2026)** | `#ffc531` | `#ffd666` | `#ffe39a` | `#07111f` | ca. 12 : 1 |
| Limette (14.–17.12.2026) | `#b8f53a` | `#cbf86b` | `#d4f98a` | `#0b1a00` | ca. 15 : 1 |
| Orange (Reserve) | `#ff7a00` | `#ff9a3d` | `#ffbd73` | `#07111f` | ca. 7,3 : 1 |

## Umschalten

Alles steckt in `website/assets/site.css`:

- **Orange** ist der Grundzustand (Block „Feinschliff Dez. 2026“, Variablen `--orange*`).
- **Signalgelb** ist ein eigener Block am Dateiende zwischen
  `/* ===== AKZENT: SIGNALGELB` und `/* ===== ENDE AKZENT ===== */`.

Zurück auf Orange: diesen Block löschen. Auf Limette: Block aus `docs/website/akzent-limette.css` statt des Gelb-Blocks ans Ende von `site.css` setzen. In `assets/fx-licht.js` die Farbe `lime=vec3(…)` mit anpassen (Gelb `1.,.77,.19`, Orange `1.,.48,.0`, Limette `.72,.96,.23`). HTML muss nicht geändert werden.

Auf hellen Flächen (weiße Kacheln) nutzt Signalgelb ein dunkles Gelb `#8a6100` (Variable `--lime-dark`), weil Gelb auf Weiß nicht lesbar ist (Limette: `#4d7a00`). Rechtstexte und Links bleiben blau.
