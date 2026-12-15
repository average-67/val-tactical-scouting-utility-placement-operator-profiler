---
sessionId: session-261212-141906-h6wf
---

# Requirements

### Overview & Goals
Write `docs/design-tasks.md` in `val-tactical-scouting-utility-placement-operator-profiler/`. It is an ordered list of small restyle tasks that Claude Code runs to bring the scout-design-v4 VALORANT look (the user's query string) into `frontend/`. Then add one row to the Log in `docs/jetbrains.md`. No other file changes. No commits.

### Scope
**In scope (only these 2 files are written):**
- `docs/design-tasks.md`: the given header block, a short "Rules for every task" section, 8 task sections and a "Left out" list.
- `docs/jetbrains.md`: one Log row.

**Out of scope:** any code change, the Design panel, presets, URL switches, Ctrl K, and rebuilding pages into the reference cards.

### Functional Requirements
- The file starts with the header block exactly as the user wrote it.
- Each task uses the given template (Agent, Files, Change, Done when, Checks). Each task covers one area and gives exact values from `looks.css` with these parameters: `tone=game`, `depth=black`, `corner=soft`, `hfont=mono`, `lfont=code`, `surface=raised2`, `bars=solid`, `density=comfy`, `layout=sidebar`, `field=horizon`, `terrain=contour`, `tgap=wide`, `hero=art`.
- Tokens come first. Components use tokens only.
- Each task says how the page looks at 375 px, and gives checks at 375, 768 and 1440 px.
- **No comments.** No task may add an explanatory, recommending or summarising comment in `.ts`, `.tsx` or `.css` files: no `//` lines, no `/* */` blocks and no `/** */` JSDoc above components, props or constants. The file quotes two examples of what is banned:
  - `/** \`page\` fields only narrow rows the page already has; the others change the API call. \`values\` is empty for "any". */`
  - `// plain text in the URL (?window=2026, not ?window=%222026%22); every page reads its search values as text`
  - Allowed: tool directives only (`oxlint-disable…`, `eslint-disable…`, `@ts-expect-error`, `@ts-ignore`, `/// <reference …>`) and lines starting with `shortcut:`. Token names and component names carry the meaning instead. If a name is unclear, rename it; do not add a comment.
  - Agents do not keep or rewrite the comments they find on lines they edit. When a comment sits inside an edited block, remove it, as the frontend-quality task does.
- The rules are respected: `rules.md` (no gradients, no glow, no load-in or scroll motion, two or three radii, no shadows on static blocks), `AGENTS.md` and `frontend/AGENTS.md` (Riot IP, one splash per screen, sentence case, no decorative strips), and the frontend-quality task (hints stay in tooltips, prose comments removed).
- The light theme and print styles are checked in a named task (task 8).
- The Ascent splash is named with its file, its catalog source and the line to add to `SOURCE.md`.

# Task list content

### Rules for every task (a section right after the header)
- Tokens only in components; no hex or rgb outside `src/index.css`.
- **Add no comments.** No `//`, `/* */` or `/** */` text that explains, recommends or restates code or product rules. This includes JSDoc on components and props, and token notes in `index.css` such as `/* hover: red tint */`. The two banned examples above are quoted word for word. The only exceptions are tool directives and `shortcut:` lines.
- Comments found inside a block you edit are removed, not reworded.
- Each task's **Done when** includes: `git diff -U0 -- frontend/src` shows no added line that starts with `//`, `/*`, `*` or `/**`, except tool directives. Reviewers run this check, and the advisor confirms it before the box is ticked.
- Hints stay in tooltips; no visible "how to read" lines.
- Sentence case, the Roundbook name, no commits.

### Exact values read from the reference
**Dark theme (VALORANT final look, `depth=black`):**
- Surfaces: bg `#000000`, surface `#0b0b0d`, raised `#151518`, line `#1f1f23`.
- Text: ink `#eef0f3`, ink2 `#b4bac2`, ink3 `#868e99`.
- Accents: accent `#ff5a64`, accent-2 `#2ee6c5`, on-accent `#05080c`.
- States: win `#5bd68a`, loss `#ff5a64`, warn `#f5c451`, tint `rgb(255 90 100 / 0.12)`.

**Light theme:**
- Surfaces: bg `#eef0f3`, surface `#ffffff`, raised `#e5e8ec`, line `#dce0e5`.
- Text: ink `#0f1923`, ink2 `#3b4450`, ink3 `#5d6670`.
- Accents: accent `#d93445`, accent-2 `#0e8c77`, on-accent `#ffffff`.
- States: win `#1e8a46`, warn `#9a6a00`, tint `rgb(217 52 69 / 0.08)`.

**Shape and type:**
- Radii: 12 px for panels and 8 px for small parts; chips and badges are pills (999 px).
- Headings: JetBrains Mono 700, letter spacing -0.04em. Page title 56 px (× 0.62, about 35 px, under 720 px). Card title 16 px.
- Labels: JetBrains Mono 500. The kicker is 13 px between accent `{` `}`.
- Body: Inter 14 px / 1.45.
- Spacing: gap 18 px. Card title padding 18 px 20 px 0. Verdict margin 12 px 18 px at 14.5 px. Body padding 14 px 18 px 16 px. Rows at least 46 px tall.

**Sidebar:**
- 232 px wide, padding 20 px 16 px, gap 14 px, right border in line colour, surface background.
- Items: padding 9 px 10 px, 8 px radius. The active item has the tint background.

**Header:**
- Splash at opacity 0.28, positioned `center 22%`.
- Pixel horizon: a 4×4 Bayer dither over the bottom 26 rows of 3 px pixels, alpha 0.18 + 0.5·r, in the accent colour.
- Header padding in the reference: 30 px 32 px, bottom 104 px. The app does not copy the 104 px bottom pad (see task 5): the header sits on every page, and 104 px plus a 56 px title pushes content down about 270 px.
- App values: bottom pad (horizon band) about 48 px on phones (under 720 px) and 72 px from `lg` up. The horizon fills the pad, so the dither covers 16 rows of 3 px on phones and 24 rows on desktop, with the same Bayer alpha curve.

**Bars and chips:**
- Bars: 8 px tall, pill track in raised, accent fill, league tick 2 px in ink.
- Chips: mono 500 12 px, padding 4 px 8 px, 1 px line border. The on state has an accent border and the tint.
- Badges: 600 11 px, padding 2 px 7 px.
- Thin rates are dimmed to 0.5.

**Backdrop (`contour`, `wide`, K = 1.1):**
- 4 px cells. A line pixel is drawn where frac(f·K) < 0.06, at alpha 0.06 (× 1.3 on light), in ink.
- It is drawn once: no time term, no pointer light, no scroll offset.

### Tasks, in order
1. **Colour, radius and shadow tokens** (layout-designer). File: `src/index.css`.
   - Map the values above onto `--ink-1..12`, primary, brand, `accent-text`, sides, charts, `--positive`, a new `--warn`, `--ring` (set to the accent) and `--accent-tint`, for `[data-game=val]` dark and light.
   - Radii: `--radius-lg` and `--radius-xl` 12 px, `--radius-md` and `--radius-sm` 8 px, `--radius-chip` 999 px.
   - Where the reference has no value (`ink-4`, 5, 7, 8, 9), keep the app's value and make sure control borders stay at 3:1 contrast.
   - The new token lines carry no trailing notes; the old trailing notes in the edited blocks are removed.
2. **Fonts and type scale** (layout-designer). Files: `index.css`.
   - `--font-heading` becomes JetBrains Mono, with a heading tracking token. Body becomes 14 px.
   - Add a label font token. Monospace stays out of sentences.
3. **Sidebar and phone header** (layout-designer). File: `shell.tsx`.
   - Desktop sidebar values as above (`lg` breakpoint). Mono labels, no uppercase. `TeamCard` and the featured links take the new surfaces.
   - Phone header at 375 px: brand, theme toggle, team card and a scrolling nav row with tap targets of at least 44 px.
   - No JSDoc is added to `Brand`, `TeamCard` or `NavLinks`.
4. **Page backdrop** (motion-designer). Files: `pixel-map.tsx`, `main.tsx`.
   - Replace the map pixels, drift, pointer glow and snow with the static contour.
   - Remove only the `SNOW` import from `pixel-map.tsx`. Leave `pixel-field.tsx` untouched: the intro screen still uses it. Done when includes `git diff --stat` showing no change to `pixel-field.tsx`, and the intro screen still renders its field.
   - It redraws only on resize and theme change. It stays hidden in print.
   - The rewritten file has no header comment and no inline notes on its constants.
5. **Page header with map art and pixel horizon** (layout-designer). Files: `shell.tsx` (`PageHead`), `public/val/map/splash-ascent.webp`, `public/val/SOURCE.md`.
   - The splash sits on the right of `PageHead` with a fade mask (the same mask approach as `Verdict`).
   - The horizon is a canvas drawn once.
   - Bottom pad (horizon band) about 48 px on phones and 72 px from `lg` up, not the reference's 104 px. Header top and side padding stays 30 px 32 px on desktop, 20 px 16 px on phones.
   - Text unchanged. At 375 px: title about 35 px, no kpis are added.
   - Done when: at 375 px the first panel starts no more than about 180 px below the top of the header; at 1440 px no more than about 220 px.
   - Asset: `splash-ascent.webp` from `Maps/7EAECC1B-4337-BBF6-6AB9-04B8F06B3319_splash.png` (check the exact name in the 13.11 catalog zip).
   - Add this line to `SOURCE.md` (documentation, not a code comment): `` - `splash-ascent.webp`: `Maps/<id>_splash.png` (Ascent, the one key-art image, in the page header) ``.
6. **Cards** (layout-designer). File: `dash.tsx` (`Block`, `Verdict`, `KpiStrip`).
   - Surface fill, 1 px line border, 12 px radius, paddings as above, mono 16 px titles.
   - No shadow at rest, no hover glow. `sub` stays in its tooltip.
   - No JSDoc above `Block` or `Verdict`.
7. **Bars and chips** (dataviz-designer). Files: `dash.tsx` (`BarList`, `PairBars`, `RefLegend`, `Seg`), `rate.tsx`, chip and badge classes.
   - Bar fill becomes the accent. Pill track, 8 px tall.
   - Pressed `Seg` and chips take the reference chip styles.
   - The existing hatch for thin rates is kept, so the legend text does not change.
8. **Light theme and print check** (layout-designer). Files: `index.css` (light blocks, `@media print`), `report-editor.css`.
   - Check the contrast of every token pair at 4.5:1 for text.
   - The print sheet stays white with no canvas and no shadow.
   - Check `/sheet` in the print preview.
   - Final comment sweep over every file the design tasks touched: no added comment lines.
   - Checks for this task add `npm --prefix frontend run e2e` after lint, build and test.

### Left out (with reasons)
- Hover glow and the pointer star: `rules.md` §2 and item 29.
- Top bar glow, blur and pull to the pointer: glass and motion that is not a response to an action.
- Film grain: decorative noise.
- Load-in rise, card reveal on scroll, count-up and split-flap numbers, letter rise: §5 (no load or scroll motion).
- Backdrop and horizon motion, splash drift and parallax: §5.
- The soft shadow under every card at rest (`raised2` / `shadow=soft`): item 5 (no shadows on static blocks). The border carries the edge instead.
- The 3 px accent strip under the header: "no decorative strips".
- The 104 px header bottom pad: the header is on every page, so it is cut to about 48 px on phones and 72 px on desktop.
- Uppercase tab labels: sentence case.
- The "how to read" line: hints stay in tooltips.
- The reference's explanatory CSS and JS comments (`looks.css`, `ui.js`): the app adds no prose comments.
- The "Scout" name, the 67 logo tiles, the Design panel, presets and Ctrl K: out of scope or the app's own branding.
- The circle theme transition: decorative.

# Log row

### Row to append to `docs/jetbrains.md` (Log table)
```md
| 2026-12-12 | zdtexus | Junie | Review scout-design-v4 `val.html` against the frontend and plan the restyle | Read `val.html`, `looks.css`, `ui.js` and the README with the chosen parameters; compared the tokens, sidebar, `PageHead`, `Block`, `Verdict` and `PixelMap`; wrote 8 tasks with exact values, a no-comments rule and a Left out list | Pending | `docs/design-tasks.md` |
```

### Not checked (to report)
- I did not render the page in a browser. Values were read from `looks.css` and `ui.js` with the selectors applied by hand.
- The exact file name of the Ascent splash in the catalog zip is unconfirmed.
- The agent names (layout-designer and the others) are assumed to be defined in `docs/design-agents.md`.

# Delivery Steps

###   Step 1: Write docs/design-tasks.md header, shared rules and tasks 1-4
`docs/design-tasks.md` exists with the exact header block, the "Rules for every task" section and the token, font, sidebar and backdrop tasks.
- Paste the user's header block word for word.
- Add "Rules for every task": tokens only; no added `//`, `/* */` or `/** */` comments, with the user's two examples quoted as banned; tool directives and `shortcut:` lines allowed; comments inside edited blocks removed; the `git diff -U0` comment check.
- Task 1: tokens in `src/index.css`, with the dark and light hex values and the radii, and no trailing token notes.
- Task 2: fonts and type scale.
- Task 3: sidebar and phone header in `shell.tsx`, with no JSDoc added.
- Task 4: static contour backdrop in `pixel-map.tsx`; only the `SNOW` import is removed from it; `pixel-field.tsx` is left alone because the intro screen uses it; no header comment.
- Each task uses the template, with 375/768/1440 checks, the comment check and the three npm checks.

###   Step 2: Add tasks 5-8 and the Left out list
The task file is complete through the light and print check, and ends with Left out.
- Task 5: `PageHead` map art and static pixel horizon, with a smaller horizon pad (about 48 px on phones, 72 px on desktop). Includes the `map/splash-ascent.webp` source and the `public/val/SOURCE.md` line.
- Task 6: `Block`, `Verdict` and `KpiStrip` card styling, with no rest shadow, no glow, hints kept in tooltips and no JSDoc.
- Task 7: bars and chips (`BarList`, `PairBars`, `Seg`, chips, badges).
- Task 8: light theme contrast, print styles check, a final comment sweep, and `npm --prefix frontend run e2e` added to its checks.
- Left out section with a reason for each item, including the reference's prose comments.
- Text follows `rules.md`: no dashes, no banned words, sentence case.

###   Step 3: Log the review in docs/jetbrains.md and report
One row is appended to the Log table, and the user gets the task count and what could not be checked.
- Append the row: 2026-12-12, zdtexus, Junie, the task, what was done (including the no-comments rule), "Pending", `docs/design-tasks.md`.
- Confirm no other file changed and nothing was committed.
- Report: 8 tasks. Not checked: the browser render, the exact splash name in the catalog, and where the agent names are defined.