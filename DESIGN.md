# DESIGN.md: TechSpec Scanner design rules

**Scope (Louis, 9 Dec 2026): these rules apply to the public website
(`website/`) only.** The web app (`public/`), its support pages and the PDF
report stay largely as they are; do not restyle them with these rules unless
Louis asks. The app inventory in section 5 is kept for reuse and reference.
Read this file before touching any CSS or markup. If a rule here conflicts with a
quick idea, the rule wins. Change the rule in this file first, then the UI.

## 0. Audit: what the repo actually has (9 Dec 2026)

| Asked for | Reality |
| --- | --- |
| `package.json` | Plain Node 18+, **zero dependencies**. No React, no bundler, no build step. `npm start` runs `server.js`. |
| Tailwind config | **Does not exist.** No Tailwind anywhere. |
| `globals.css` | **Does not exist.** The global styles are three hand-written CSS files: `public/styles.css` (3,744 lines, web app + PDF), `public/support/support.css` (634 lines, support pages), `website/assets/site.css` (129 lines, website). |
| shadcn/ui | **Not installed and cannot be used as-is.** shadcn/ui needs React + Tailwind. The app is vanilla HTML + JS (`public/index.html`, `public/app.js`). |
| Components | No component files. "Components" are CSS classes plus the `render*`/`show*` functions in `public/app.js` that write HTML. Listed in section 5. |

What the current CSS does today, and what these rules replace:

- Fonts: `Inter, system-ui, …` in the app and support pages; `system-ui, Roboto, Arial` on the website. All banned below.
- Color: about 20 variables per theme (`--accent` #2563eb blue, `--teal`, `--warning`, …), 3 themes (light, dark, workshop), plus a separate palette on the website. Too many colors.
- Spacing: mostly 6/10/12/14/18 px. Off-rhythm.
- Type: 12–14 px for most text, weights 500–950 all mixed. Little contrast.
- Radius: 49× `8px`, plus 6/10/12/14/30/999 px.
- Shadows: soft `rgba(16,32,51,.11)` shadows on panels via `--shadow`.
- The website has a `.grid-3` of `.card`s (rounded, bordered, three in a row). That pattern is now forbidden.

## 1. Aesthetic direction: **Technical (engineering datasheet)**

The app identifies mechanical parts. It should look like a good manufacturer's
datasheet or a technical drawing: precise, dense where it matters, honest about
uncertainty, no decoration. Hierarchy comes from **type and space**, not from
boxes, borders and shadows.

- Left-aligned, on a grid. Measurements and codes in mono.
- Thin rules (1px) separate data, like a table in a datasheet. No boxed cards.
- One loud color (Signal orange) marks the one thing that matters on a screen.
- Real content only: real part names, real measurements ("M8 × 1.25, ISO 4017"),
  real German UI copy. Never Lorem ipsum, never "Feature one / Feature two".

## 2. Fonts

All three are SIL Open Font License, **self-hosted as `.woff2`** in
`public/fonts/` and `website/assets/fonts/`. Never load from Google Fonts or any
CDN (privacy: the site promises "no external requests"; see top of
`website/assets/site.css`). Add each font to `docs/legal/third-party-inventory.md`.

| Role | Font | Weights used | Use |
| --- | --- | --- | --- |
| Display | **Archivo** (variable, width axis) | 200 and 800 only | Page titles, part name on the result, website hero |
| Body | **IBM Plex Sans** | 400, 600 | Running text, buttons, form labels |
| Mono | **JetBrains Mono** | 400, 700 | Measurements, standards (DIN/ISO), confidence %, scan IDs, small labels |

```css
--font-display: "Archivo", "Helvetica Neue", sans-serif;
--font-body: "IBM Plex Sans", "Helvetica Neue", sans-serif;
--font-mono: "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace;
```

**NEVER use:** Inter, Roboto, Open Sans, Arial, system-ui (also not
`-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"` as the primary font).
Fallbacks in a stack are fine only after the self-hosted font.

## 3. Color

ONE dominant color, ONE accent. Everything else is a tint of those two, made with
`color-mix()`. Defined once in `:root` and used only through variables. No hex
values outside the `:root` blocks.

```css
:root {
  /* the two colors */
  --ink: #0e2235;      /* dominant: blueprint ink. Text, rules, dark surfaces */
  --signal: #ff5f1f;   /* accent: signal orange. Primary action, key value, focus */

  /* neutrals (paper is the background, not a third color) */
  --paper: #f5f3ee;

  /* derived only, never new hues */
  --ink-70: color-mix(in srgb, var(--ink) 70%, var(--paper));  /* secondary text */
  --ink-40: color-mix(in srgb, var(--ink) 40%, var(--paper));  /* hint text */
  --ink-12: color-mix(in srgb, var(--ink) 12%, var(--paper));  /* 1px rules */
  --ink-04: color-mix(in srgb, var(--ink) 4%, var(--paper));   /* quiet fills */
  --signal-12: color-mix(in srgb, var(--signal) 12%, var(--paper)); /* warning fills */
  --signal-text: color-mix(in srgb, var(--signal) 60%, var(--ink)); /* orange TEXT, 5.6:1 on paper */
}

:root[data-theme="dark"],
:root[data-theme="workshop"] {
  --paper: #0e2235;   /* ink becomes the surface */
  --ink: #f5f3ee;     /* paper becomes the text */
  --signal: #ff7a3d;  /* slightly lighter for contrast on dark */
  --signal-text: var(--signal); /* 6.2:1 on ink */
}
```

Rules:
- Signal orange appears **once or twice per screen**: the main action and/or the
  one value the user must check. Not on headings, not as decoration.
- Pure `--signal` on paper is only 2.7:1, so it is for fills (buttons, bars,
  markers) with ink text on top (5.3:1). Orange **text** always uses `--signal-text`.
- Warnings ("measure before use", low confidence) use `--signal-text` on
  `--signal-12`. Errors and destructive buttons also use `--signal`, with an
  explicit word ("Löschen", "Fehler"); no separate red.
- The two dark themes (dark, workshop) become one dark theme with the same two
  colors swapped. Workshop stays as a name in settings if needed, same tokens.
- **Banned:** purple or indigo gradients on white (or anywhere). No gradients on
  backgrounds at all; the current `--page-wash` and grid backgrounds go.
- Contrast: body text ≥ 4.5:1, large display ≥ 3:1. Check `--ink-40` only on
  hints, never on body text.

## 4. Spacing and type scale

### 8px rhythm

```css
--space-1: 8px;   --space-2: 16px;  --space-3: 24px;  --space-4: 32px;
--space-6: 48px;  --space-8: 64px;  --space-12: 96px;
```

- Every margin, padding, gap and fixed height is a multiple of 8. Only exception:
  4px inside a single control (icon to label). No 6/10/12/14/18 px.
- Line heights land on the grid too: body 16/24, display 48/48.
- Tap targets at least 48px high.

### Type scale: weight extremes, 3× size jumps

| Token | Size | Font / weight | Use |
| --- | --- | --- | --- |
| `--fs-label` | 12px | Mono 700, uppercase, `letter-spacing: .08em` | Field labels, units, section tags |
| `--fs-body` | 16px | Body 400 (600 for emphasis) | Everything you read |
| `--fs-display` | 48px (3× body) | Display 800 **or** 200 | Page title, part name on result |
| `--fs-hero` | 144px (3× display) | Display 200 or 800 | Website hero only; `clamp(72px, 18vw, 144px)` on small screens |

- No 1.5× steps. There is no 20/24/28/32 px heading. A section heading is 16px
  Body 600 or a 12px mono label plus space above, not a bigger size.
- Pair the extremes: e.g. part name in Display 800, its category in Display 200
  at the same size.
- Measurements in the result table: 16px Mono 400, value right-aligned.

## 5. Components: reuse, don't hand-roll

### shadcn/ui
Not available (needs React + Tailwind). **Option only**, if the app is ever moved
to React after the feature freeze. Then use its primitives (`Button`, `Dialog`,
`Sheet`, `Tabs`, `Toast`/`Sonner`, `Progress`, `Select`, `Switch`, `Table`) from
`@/components/ui/*`, themed with the tokens above. Until then: do not add React,
Tailwind or a build step to style things.

### Real components in this repo (use these)

Web app: CSS in `public/styles.css`, logic in `public/app.js`, markup in `public/index.html`.

| Component | CSS (line) | JS / markup |
| --- | --- | --- |
| Primary button | `.primary-btn` (1005), `.compact` | — |
| Secondary button | `.secondary-btn` (1033), `.danger`, `.strong-danger`, `.full-width` | — |
| Text button | `.text-btn` (1210) | — |
| Bottom navigation | `.app-nav` (272), `.nav-btn` (298) | `showPage()` (app.js 5162) |
| Page shell | `.app-page`, `.page-header` (364), `.page-panel` (345) | `showPage()` |
| Photo capture slots | `.scan-slots` (501), `.photo-slot` (628), `.slot-icon`, `.slot-input` | `renderPreviews()` (4106) |
| Result view | `.results-panel` (401) | `renderResult()` (4370), `renderConfidenceExplanation()` (4434) |
| Data list | `.list-section` (2239), `.warnings` | `renderList()` (4667) |
| Source tag | `.source-pill` (2218) | — |
| Verification checklist | `.verification-checklist` (1075), `.verification-row` | in `index.html` (~344) |
| Stats | `.stats-grid`, `.stat-card` (1867) | `renderReportsEvaluationSummary()` |
| Usage meter | `.usage-meter`, `.meter-track` (1508) | `renderUsageMeter()` (5588) |
| History / library | `.history-panel` (1191), `.history-list` | `renderHistory()` (4805), `renderLibrary()` (5297) |
| Safety dialog | `.safety-dialog` (166), `.safety-card` | `showSafetyDialog()` (2829) |
| Toast | `.toast-box` (2396) | `showToast()` (5876) |
| Error | — | `showError()` (5858) |
| Loader / splash | `.brand-loader` (2008), `.app-splash`, `.splash-card` (142) | `setLoading()` (5840) |
| PDF report | print styles in `styles.css` (pt sizes) | `buildReportMarkup()` (5645) |

Support pages: `public/support/support.css` + `support.js` (shared by all pages in `public/support/`).

Website: `website/assets/site.css` + `site.js`.

| Component | CSS (line) |
| --- | --- |
| Header + mobile nav | `.site-header`, `.nav`, `.nav-toggle` (~30) |
| Section / narrow text page | `.section` (48), `.narrow` (49) |
| Label / lead | `.label` (51), `.lead` (56) |
| Buttons | `.btn` (60), `.btn-primary` (61), `.btn-ghost` (63) |
| Notice | `.notice` (99) |
| Steps | `.step` (96) |
| App mockup | `.mock` (75) |
| Footer | `.site-footer` (123) |
| `.grid-3` + `.card` (89–94) | **Do not reuse**: it is the forbidden three-cards pattern. Replace with a ruled list. |

Rule: before writing a new class, check this table. Extend an existing class with
a modifier (`.secondary-btn.danger`) rather than creating a near-copy. When a
new component is really needed, add it to this table in the same PR.

## 6. Shape, lines, depth

- Radius: `0` for panels and sections, `2px` for buttons and inputs, `999px` only
  for the `.source-pill` tag. Nothing else.
- Separation: 1px `--ink-12` rules and space. Not boxes inside boxes.
- Shadows: **none by default.** Only two elements float and get one real shadow:
  the safety dialog and the toast (`0 16px 48px color-mix(in srgb, var(--ink) 24%, transparent)`).

## 7. Forbidden

- Three rounded cards in a row (feature cards, stat cards, step cards, any).
- Centered-everything heroes (centered title + centered text + centered buttons).
  Heroes are left-aligned on the grid. Centering is allowed only for a single
  empty-state line or the splash logo.
- 0.1-opacity drop shadows on everything (the current `--shadow` pattern).
- Purple or indigo gradients on white; any background gradient.
- Inter, Roboto, Open Sans, Arial, system-ui.
- Lorem ipsum, "Feature one / two / three", fake stats, stock icons as decoration.
- Hex colors outside `:root`, spacing values not on the 8px rhythm, font sizes
  outside the four tokens (except pt sizes inside the PDF print styles, which
  follow the same ratios).
- Emoji as icons.

## 8. Before any UI PR

1. Name the screen and which components from section 5 it reuses.
2. Grep the diff for banned fonts, hex values outside `:root`, off-grid px values.
3. Screenshot light + dark on a phone width (390px) and desktop.
4. Run `npm run release:audit`, `npm run native:audit`, `npm run smoke`.

## Reference: Bloom (landing page structure only)

Louis chose (9 Dec 2026): take Bloom's **page structure**, not its style. Colors,
fonts, radius and all bans from sections 2–7 still apply. No violet, no Clash
Display, no 20px cards, no three cards in a row.

Website section order, in the technical language of this file:

1. **Nav**: wordmark left, "So funktioniert's / Preise / Support" links, one
   `--signal` button "Beta testen" right. 64px high, 1px rule below.
2. **Hero**: left-aligned H1 at `--fs-hero` (weight pair 800/200), one subhead,
   CSS-drawn store badges (App Store "bald verfügbar", Web-Beta live; no logos
   we are not allowed to use), and a CSS-only phone frame (2px radius, ink
   outline) showing the real result screen. No stock screenshots.
3. **Functions**: three functions as a **ruled, numbered list** (01/02/03, one
   row each), not three cards. CSS/mono glyphs only, no icon library.
4. **Social proof**: real beta tester quotes only, as a ruled list with name +
   role. Until real quotes exist, show the real beta numbers instead. No
   invented ratings like "4.9 ★".
5. **Pricing**: Free vs Pro toggle (Monat/Jahr). Pro highlighted by size and a
   2px `--signal` top rule, not a colored box. Prices only once decided.
6. **Footer CTA**: one line "Erstes Bauteil jetzt scannen" + button. Bloom allows
   one gradient here; we use none, the `--ink` surface (dark band) instead.
