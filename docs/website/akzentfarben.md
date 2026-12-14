# Akzentfarben der Website

Blau (`--accent #165dff`) bleibt immer die Hauptfarbe. Dazu gibt es einen zweiten Akzent für Knöpfe, Beta-Kapsel, das hervorgehobene Wort im Hero, Kärtchen-Rand, Laufband-Sterne, Kachel-Ecken sowie aktive Schritt-Nummer und Fortschrittslinie bei „So funktioniert’s“.

| Variante | Farbe | Hover | Text auf Dunkel | Knopfschrift | Kontrast Knopf |
| --- | --- | --- | --- | --- | --- |
| **Limette (aktiv seit 14.12.2026)** | `#b8f53a` | `#cbf86b` | `#d4f98a` | `#0b1a00` | ca. 15 : 1 |
| Orange (Reserve) | `#ff7a00` | `#ff9a3d` | `#ffbd73` | `#07111f` | ca. 7,3 : 1 |

## Umschalten

Alles steckt in `website/assets/site.css`:

- **Orange** ist der Grundzustand (Block „Feinschliff Dez. 2026“, Variablen `--orange*`).
- **Limette** ist ein eigener Block am Dateiende zwischen
  `/* ===== AKZENT: LIMETTE` und `/* ===== ENDE AKZENT ===== */`.

Zurück auf Orange: diesen Block löschen. Wieder auf Limette: Block aus `docs/website/akzent-limette.css` ans Ende von `site.css` kopieren. HTML und JS müssen nicht geändert werden.

Auf hellen Flächen (weiße Kacheln) nutzt Limette ein dunkles Grün `#4d7a00`, weil Limette auf Weiß nicht lesbar ist. Rechtstexte und Links bleiben blau.
