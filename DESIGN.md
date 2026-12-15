# DESIGN.md: TechSpec Scanner design rules

**Scope (Louis, 9 Dec 2026): these rules apply to the public website
(`website/`) only.** The web app (`public/`), its support pages and the PDF
report stay largely as they are; do not restyle them with these rules unless
Louis asks. The app inventory in section 5 is kept for reuse and reference.

**Update (Louis, 15 Dec 2026): the web app now follows the website look.**
`public/app-theme.css` (loaded after `public/styles.css`) gives the app the
dark glass style of the website hero: navy background, glass render in the
page header, Archivo headlines, JetBrains Mono labels, glass cards and lime
(`#b8f53a`) for the main action and active states. Themes: `dark` (default,
lime accent), `light` (frosted ice glass, electric blue `#165dff` accent, the
render shown inverted), `workshop` (shown as "High contrast": graphite, solid
cards, signal yellow `#ffd400`). Each theme sets the `--acc*` variables; never
hard-code an accent colour. The result header shows the scanned photo. The support pages and the
PDF report are unchanged.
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

## 1. Aesthetic direction: **Technical, dark (navy + electric blue, scan cyan for measuring details)**

Inspired by sallmannshofer.com and flokensocialmediasolutions.com (see
"Reference" at the end). The site should look like a confident Austrian tech
studio presenting a precise tool: big condensed headlines, mono eyebrow labels,
numbered ruled lists, and sections that alternate between deep navy and light
paper. Hierarchy comes from **type and space**, not from boxes and shadows.

- Left-aligned on a 12-column grid. Measurements and codes in mono.
- Sections alternate: navy (hero, process, final CTA) and paper (functions,
  pricing, FAQ). That contrast replaces borders and shadows.
- One loud color (electric blue) marks the one thing that matters per section.
- Real content only: real part names, real measurements ("M8 × 40, ISO 4017"),
  real German copy. Never Lorem ipsum, never "Feature one / Feature two".

## 2. Fonts

All three are SIL Open Font License, **self-hosted as `.woff2`** in
`public/fonts/` and `website/assets/fonts/`. Never load from Google Fonts or any
CDN (privacy: the site promises "no external requests"; see top of
`website/assets/site.css`). Add each font to `docs/legal/third-party-inventory.md`.

| Role | Font | Weights used | Use |
| --- | --- | --- | --- |
| Display | **Archivo** (variable, width axis) | 800 condensed (`font-stretch: 62%`, uppercase) and 200 normal width | Headlines (800, uppercase, tight), contrast lines and big numbers (200) |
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

ONE dominant color, ONE accent (blue), plus `--signal` cyan only for small measuring marks (Louis, 9 Dec 2026). Everything else is a tint of those, made with
`color-mix()`. Defined once in `:root` and used only through variables. No hex
values outside the `:root` block.

```css
:root {
  /* the two colors */
  --ink: #07111f;      /* dominant: deep navy. Dark sections, text on paper */
  --accent: #165dff;   /* accent: electric blue. Primary button, key word, links, focus */
  --signal: #1ec5d8;   /* second, small accent: scan cyan. Only measuring details (see "Own signature") */

  /* neutrals (backgrounds, not extra colors) */
  --paper: #f4f5f2;    /* light sections */
  --white: #ffffff;    /* text on navy */

  /* derived only, never new hues */
  --ink-70: color-mix(in srgb, var(--ink) 70%, var(--paper));   /* secondary text on paper */
  --ink-12: color-mix(in srgb, var(--ink) 12%, var(--paper));   /* 1px rules on paper */
  --white-70: color-mix(in srgb, var(--white) 70%, var(--ink)); /* secondary text on navy */
  --white-14: color-mix(in srgb, var(--white) 14%, var(--ink)); /* 1px rules on navy */
  --accent-on-ink: color-mix(in srgb, var(--accent) 70%, var(--white)); /* blue text on navy */
  --accent-text: var(--accent);                                          /* blue text on paper */
  --signal-text: color-mix(in srgb, var(--signal) 55%, var(--ink));     /* cyan marks on paper */
}
```

Contrast (checked): ink on paper 17:1, `--accent` on paper 4.8:1, white on
`--accent` 5.2:1, `--accent` on navy only 3.7:1, so blue **text** on navy uses
`--accent-on-ink` (~5.5:1). `--signal` is never used for body text: only for
marks, lines, the scan beam and small mono labels on navy (9:1).

Rules:
- Blue appears **once or twice per section**: the primary button and/or one
  highlighted word in a headline. Not on every heading, not as decoration.
- Warnings ("measure before use") use ink text with a 2px `--accent` left rule.
- No separate dark theme: the navy/paper rhythm is fixed
  by section, in light and dark system mode alike.
- **Banned:** purple or indigo anywhere, gradients on white, multi-color
  gradients (no blue→cyan like Floken). At most one radial glow of `--accent`
  at low strength behind the hero visual on navy.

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

- Radius: `0` for sections, `8px` for buttons, inputs and the scan image,
  `16px` for the phone mockup and bento tiles, `999px` for the header button.
  Louis (9 Dec 2026): rounded, not angular.
- Separation: 1px `--ink-12` rules and space. Not boxes inside boxes.
- Shadows: **none by default.** Only two elements float and get one real shadow:
  the hero phone mockup and the mobile menu (`0 32px 64px color-mix(in srgb, var(--ink) 40%, transparent)`).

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
   `--accent` button "Beta testen" right. 64px high, 1px rule below.
2. **Hero**: left-aligned H1 at `--fs-hero` (weight pair 800/200), one subhead,
   CSS-drawn store badges (App Store "bald verfügbar", Web-Beta live; no logos
   we are not allowed to use), and a CSS-only phone frame (16px radius) showing the real result screen. No stock screenshots.
3. **Functions**: three functions as a **ruled, numbered list** (01/02/03, one
   row each), not three cards. CSS/mono glyphs only, no icon library.
4. **Social proof**: real beta tester quotes only, as a ruled list with name +
   role. Until real quotes exist, show the real beta numbers instead. No
   invented ratings like "4.9 ★".
5. **Pricing**: Free vs Pro toggle (Monat/Jahr). Pro highlighted by size and a
   2px `--accent` top rule, not a colored box. Prices only once decided.
6. **Footer CTA**: one line "Erstes Bauteil jetzt scannen" + button. Bloom allows
   one gradient here; we use the `--ink` band with at most one soft `--accent` radial glow.

## Reference: sallmannshofer.com + flokensocialmediasolutions.com

Louis' visual target for the website (9 Dec 2026): "so soll es ungefähr
aussehen". Take the design language, never copy layouts, text or images.

| Aspect | Sallmannshofer | Floken | What we take |
| --- | --- | --- | --- |
| Colors | `#07111f` navy, `#165dff` blue, `#f4f5f2` paper | `#061024` navy, `#1d4ed8` blue, white | Navy + paper from there; plus scan cyan as a small second accent (see "Own signature") |
| Headline font | Inter, ~78px, weight 570 | Anton, uppercase, ~64px | Archivo 800 condensed uppercase (Anton feel, but 200/800 pair possible) |
| Body / mono | Inter | Archivo + JetBrains Mono | IBM Plex Sans + JetBrains Mono |
| Eyebrow | blue mono-ish caps with a short line before it | mono caps "SCHRITT 1 · …" | `--fs-label` mono caps, `--accent-on-ink`/`--accent`, 24px line before |
| Hero | dark photo, left text, two buttons | left headline, phone mockups, rating line | Navy hero, left headline, CSS phone with the real result screen |
| Lists | numbered rows 01/02/03 with rules on navy | numbered steps | Process as ruled numbered list on navy |
| Cards | 24px radius, one blue highlight card | 26px dark cards | Max 4 bento tiles in an uneven grid, one blue; never 3 equal in a row |
| Rhythm | dark/white sections alternate | photo bands, marquee | Navy/paper alternation; one marquee band of real part types is allowed |
| Motion | `.reveal` on scroll | reveal, marquee | See "Motion" below |

Not taken: Inter (banned), blue→cyan gradients, centered section headings,
stock/automotive photos, invented ratings or review counts.

## Motion (Louis, 9 Dec 2026: "nicht starr, dynamische Aspekte")

A few connected movements that all tell the scanning story, implemented in
`website/assets/site.js` + the "Motion" block of `website/assets/site.css`:

1. Hero headline lines rise in once on load.
2. Hero phone runs a scan loop (9s): only the beam sweeps the photo; the result
   stays fully readable (no empty or faded states, Louis 9 Dec).
3. Marquee band of real part types (pauses on hover).
4. Sections and tiles reveal once on scroll (`.reveal`).
5. "How it works" line fills with scroll progress.
6. Hover: tiles lift 4px with a blue border, button arrows slide 4px.

Nothing else moves. All motion is off with `prefers-reduced-motion` and when JS
is off (content is visible by default; `.motion` on `<html>` enables it).
The phone mockup is a miniature: text inside it may use 14px/32px sizes.

## Backgrounds and header (Louis, 9 Dec 2026: closer to Sallmannshofer)

- Navy sections use `.has-bg`: our own SVG `website/assets/hero-lines.svg`
  (soft blue glow, large concentric rings, a cyan-marked measuring scale, thin light lines flowing to the
  right, a few dots). Own artwork only; never copy images from reference sites.
- Header: same navy as the hero, 80px high, white bold links with an underline
  for the current page, blue pill button "Join the beta". Gets a hairline and
  blur once you scroll.
- Sub pages (support, legal, 404) open with a navy page hero: breadcrumbs,
  eyebrow with line, big headline, one-line meta.

## Own signature (Louis, 9 Dec 2026: "fast zu ähnlich wie Sallmannshofer")

Layout, backgrounds, fonts and motion stay. These details make the site ours,
all taken from measuring and datasheets:

- **Blue stays dominant, scan cyan is a second, small accent** (Louis, 9 Dec
  2026). Blue: buttons (incl. the rounded header button), links, key word,
  highlighted tile. Cyan (`--signal`): scan beam and frame corners, eyebrow
  dimension line, nav underline, marquee `+`, step progress line, crop marks,
  measuring scale and crosshair in the background.
- **Ruler edge.** `--ticks` draws ruler ticks (minor every 8px, major every
  40px) along the top of the marquee and the footer, instead of a plain hairline.
- **Dimension-line eyebrow.** The eyebrow marker is `|—|`, a dimension line,
  not a plain dash.
- **Measuring grid.** `.grid-paper` puts a faint 40px grid (ink at 5%) on the
  features section, like graph paper.
- **Crop marks.** Bento tiles show two corner marks (like the scanner frame in
  the phone) on hover; the highlighted blue tile shows them always.
- **Measuring scale in the background.** `hero-lines.svg` adds a 120-tick scale
  around the ring, quadrant marks and a small crosshair at its centre.
