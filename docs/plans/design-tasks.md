# Design tasks: scout-design-v4 look in the frontend

Written by Junie from a review of `scout-design-v4/val.html` against `frontend/`.

How to run this file (Claude Code):

1. Take the first unticked task. Call the advisor before starting it.
1. Give the task to the subagent it names, with the task text and the files it lists. Subagents run on Sonnet.
1. Run the task's checks. Call the advisor before marking it done.
1. Tick the box, and note under the task anything you changed from the plan.
1. After the last task, run `design-reviewer` and then `visual-qa` over the whole change, and add one row to the Log in `docs/jetbrains.md`. No commits.

Commits: on 2026-12-12 the user asked for one commit per task on `feat/design-system`. That replaces "No commits" above.

Source: Junie's approved plan `.junie/plans/design-tasks-scout-v4.md`. Junie did not write this file, so Claude Code wrote it from that plan.

## Rules for every task

- Tokens only in components. No hex or rgb outside `src/index.css`.
- **Add no comments.** No `//`, `/* */` or `/** */` text that explains, recommends or restates code or product rules. This includes JSDoc on components and props, and token notes in `index.css` such as `/* hover: red tint */`. Two banned examples, word for word:
  - `/** \`page\` fields only narrow rows the page already has; the others change the API call. \`values\` is empty for "any". \*/\`
  - `// plain text in the URL (?window=2026, not ?window=%222026%22); every page reads its search values as text`
- Allowed: tool directives (`oxlint-disable…`, `eslint-disable…`, `@ts-expect-error`, `@ts-ignore`, `/// <reference …>`) and lines that start with `shortcut:`.
- Comments inside a block you edit are removed, not reworded.
- Each task's **Done when** includes: `git diff -U0 -- frontend/src` shows no added line that starts with `//`, `/*`, `*` or `/**`, except tool directives.
- Hints stay in tooltips. No visible "how to read" lines.
- Sentence case and the Roundbook name.

## Reference values (`tone=game`, `depth=black`, `corner=soft`, `hfont=mono`, `lfont=code`, `bars=solid`, `density=comfy`)

- Dark: bg `#000000`, surface `#0b0b0d`, raised `#151518`, line `#1f1f23`; ink `#eef0f3`, ink2 `#b4bac2`, ink3 `#868e99`; accent `#ff5a64`, accent-2 `#2ee6c5`, on-accent `#05080c`; win `#5bd68a`, loss `#ff5a64`, warn `#f5c451`, tint `rgb(255 90 100 / 0.12)`.
- Light: bg `#eef0f3`, surface `#ffffff`, raised `#e5e8ec`, line `#dce0e5`; ink `#0f1923`, ink2 `#3b4450`, ink3 `#5d6670`; accent `#d93445`, accent-2 `#0e8c77`, on-accent `#ffffff`; win `#1e8a46`, warn `#9a6a00`, tint `rgb(217 52 69 / 0.08)`.
- Radii: 12 px panels, 8 px small parts, 999 px chips and badges.
- Type: headings JetBrains Mono 700, tracking -0.04em, page title 56 px (about 35 px under 720 px), card title 16 px. Labels JetBrains Mono 500, kicker 13 px. Body Inter 14 px / 1.45.
- Spacing: gap 18 px. Card title padding 18 px 20 px 0. Verdict margin 12 px 18 px at 14.5 px. Body padding 14 px 18 px 16 px. Rows at least 46 px.
- Sidebar: 232 px, padding 20 px 16 px, gap 14 px, right border in line colour, surface background. Items 9 px 10 px, 8 px radius, active item on the tint.
- Header: splash at opacity 0.28, `center 22%`. Pixel horizon: 4×4 Bayer dither in 3 px pixels, alpha 0.18 + 0.5·r, accent colour.
- Bars: 8 px, pill track in raised, accent fill, league tick 2 px in ink. Chips: mono 500 12 px, 4 px 8 px, 1 px line border; on state with accent border and tint. Badges: 600 11 px, 2 px 7 px. Thin rates dimmed to 0.5.
- Backdrop (`contour`, `wide`, K = 1.1): 4 px cells; a line pixel where frac(f·K) < 0.06, alpha 0.06 (× 1.3 on light), in ink. Drawn once: no time term, no pointer light, no scroll offset.

## [x] 1. Colour, radius and shadow tokens

- Agent: layout-designer
- Files: `frontend/src/index.css`, `frontend/src/motion.css`
- Change: map the reference values onto `--ink-1..12`, `--primary`, `--brand`, `--accent-text`, sides, charts, `--positive`, a new `--warn`, `--ring` (the accent) and `--accent-tint`, in `[data-game="val"]` dark and light. shadcn's `--accent` stays the hover surface. Radii: `--radius-lg` and `--radius-xl` 12 px, `--radius-md` and `--radius-sm` 8 px, `--radius-chip` 999 px. Where the reference has no value (`ink-4`, 5, 7, 8, 9) keep the app's value and keep control borders at 3:1. No trailing notes on token lines.
- Done when: at 375, 768 and 1440 px the pages use the black surfaces and the new red; text pairs reach 4.5:1; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
- Changed from the plan: no `--warn` token, nothing in the app uses one yet. Light keeps darker text colours where the reference misses 4.5:1: `--accent-text` `#c8303f` (`#d93445` is 4.1:1 on `#eef0f3`), `--side-2` `#0b7a67` (`#0e8c77` is 4.2:1 on white) and `--positive` `#187a47` (`#1e8a46` is 4.4:1). `.nav-ind` in `motion.css` takes `--radius-md`. This file was built from the plan in the same commit.

## [x] 2. Fonts and type scale

- Agent: layout-designer
- Files: `frontend/src/index.css`
- Change: `--font-heading` becomes JetBrains Mono, with a heading tracking token, applied to `h1`, `h2`, `h3`. Body becomes 14 px. Add a label font token. Monospace stays out of sentences.
- Done when: at 375, 768 and 1440 px headings are mono and body text is Inter 14 px; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
- Changed from the plan: the heading font and tracking reach `h1`, `h2` and `h3` through one base rule, since no component used `font-heading`. Utilities on a heading (weight, tracking) still win; tasks 5 and 6 set those. The stale type scale note in `index.css` is removed.
- After review: the Match report sheet (`.paper`) keeps Inter headings with normal tracking. Its headings are sentences, and the sheet is its own printed document.

## [x] 3. Sidebar and phone header

- Agent: layout-designer
- Files: `frontend/src/components/scout/shell.tsx`
- Change: desktop sidebar from `lg`: 232 px, 20 px 16 px padding, 14 px gap, surface background, line border. Mono labels, no uppercase. `TeamCard` and the featured links take the new surfaces, no rest shadow. Phone header at 375 px: brand, theme toggle, team card and a scrolling nav row with tap targets of at least 44 px. No JSDoc on `Brand`, `TeamCard` or `NavLinks`.
- Done when: at 375 px the nav row scrolls sideways without page scroll and each tab is 44 px tall; at 768 px the same; at 1440 px the sidebar is 232 px; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
- Changed from the plan: nav item labels are mono 500 too, as the reference tabs are mono (sentence case kept). The featured links and the team card sit on `--raised` with no shadow; the active featured link now shows the tint (before, `bg-card` hid it), through `inactiveProps`. The old JSDoc on `TeamCard` is removed. Not yet checked in a browser: see the final `visual-qa` pass.
- After review: at the user's request the sidebar is 252 px and the main column caps at 1360 px (was 1180 px). The team dialog offset in `team-picker.tsx` follows the sidebar (it still had the old 248 px, missed in this task).

## [x] 4. Page backdrop

- Agent: motion-designer
- Files: `frontend/src/components/scout/pixel-map.tsx`, `frontend/src/main.tsx`
- Change: replace the map pixels, drift, pointer glow and snow with the static contour. Remove only the `SNOW` import from `pixel-map.tsx`; leave `pixel-field.tsx` alone, the intro uses it. Redraw only on resize and theme change. Hidden in print. No header comment, no notes on constants.
- Done when: at 375, 768 and 1440 px the contour lines sit still behind the panels; `git diff --stat` shows no change to `pixel-field.tsx`; the intro still renders its field; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
- Changed from the plan: `main.tsx` needed no change: it keeps rendering `PixelMap`, which now draws the contour. The stale backdrop note in `index.css` is removed. `pixel-field.tsx`, `--snow` and `/bg-map.png` stay for the intro. The canvas is drawn at a quarter of the window size and scaled up with `image-rendering: pixelated`.
- After review: at the user's request the backdrop is live again, an exception to `rules.md` §5 and to this task. The contours drift slowly. The mouse does not bend the lines. It copies the reference `ui.js` contour rule. Bands alternate between front (even `floor(v)`) and back (odd). Near the pointer, lines turn `--brand` at 0.06 + 0.45·near. Only front bands fill, with a checkerboard of `--brand` pixels at 0.25·near. At the user's request the bands are wider (field scale 0.7 instead of 1.1, line threshold scaled to keep the line width), and near is a wobbly circle, not the star: radius 130 px, with an edge of 1 + 0.18·sin(3θ + φ) + 0.1·sin(5θ − 1.3φ) and φ moving with time. Unlike the reference, near is left behind by movement and fades in 0.6 s, also while the pointer rests. It runs at 30 fps, pauses in a hidden tab, ignores touch, and stays still under reduced motion.
- After review, at the user's request: the drift is about 2.7 times faster (`DRIFT` 0.0006). The circle is rounder (wobble 0.07 and 0.04). Front bands take a flat `--brand` fill at 0.16 instead of the checkerboard. Back bands near the cursor take a flat `--foreground` fill at 0.005, the faintest canvas alpha step (1 of 255).
- After review, at the user's request: the field no longer travels toward one corner. Its three parts change weight in place over time. Bumps and dips (one per 350,000 px², 120–260 px wide, 7–13 s life) rise at random spots, which draws a ring with a hole inside, then sink and come back somewhere else.
- After review, at the user's request: the contour lines are 1 px strokes traced by marching squares on the 4 px grid, at `--foreground` 0.12. They replace the pixel cells. Hover fills are drawn per device pixel with smooth edges. Rings come more often and rise higher (5–9 s life, height 3–5), and the field changes shape a little faster.
- After review, at the user's request: the hover falloff is 1 − (d / edge)⁴ instead of linear, so each stamp keeps most of its size until it is nearly gone. The trail ends in a round cap instead of a point.

## [x] 5. Page header with map art and pixel horizon

- Agent: layout-designer
- Files: `frontend/src/components/scout/shell.tsx` (`PageHead`), `frontend/public/val/map/splash-ascent.webp`, `frontend/public/val/SOURCE.md`
- Change: the splash sits on the right of `PageHead` with a fade mask (as in `Verdict`), opacity 0.28, `center 22%`. The horizon is a canvas drawn once. Bottom pad about 48 px on phones and 72 px from `lg` up. Top and side padding 30 px 32 px on desktop, 20 px 16 px on phones. Text unchanged. At 375 px the title is about 35 px. One key-art image per screen. Hidden in print. Add the splash line to `SOURCE.md`.
- Done when: at 375 px the first panel starts no more than about 180 px below the top of the header; at 1440 px no more than about 220 px; 768 px in between; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
- Changed from the plan: the splash shows only on pages whose answer card has no image of its own (Start, Summary, Counters, Match report, Accuracy, About). The eight pages with an agent portrait, agent icon or map image in the answer pass `art={false}`, so each screen keeps one large image. The catalog zip is not on this machine, so `SOURCE.md` names the `Maps/` folder and the reference copy, not the exact catalog file name. Measured: the first panel starts 150 px below the header top at 375 px, 179 px at 768 px and 203 px at 1440 px. Title is mono 700, 35 px under 720 px and 56 px above.
- After review: the 56 px title starts at `lg`, not 720 px; at 768 px a long title such as "Prepare against Cloud9" took two lines at 56 px. On Start at 375 px that title wraps at 35 px, so the first panel starts 191 px below the header top, a little over the 180 px target. The other pages measure 150 px.
- After review: at the user's request the head matches the reference layout. A `{ team, league }` line in mono 13 px with accent braces sits above the title, and a stat box on `--raised` shows Series won and Maps won as x/n (mono 700 34 px, labels 11 px). The page name stays the title, and there is no red strip under the head. The first panel now starts 286 px below the header top at 375 px (the stat box stacks under the title), 190 px at 768 px and 234 px at 1440 px.

## [x] 6. Cards

- Agent: layout-designer
- Files: `frontend/src/components/scout/dash.tsx` (`Block`, `Verdict`, `KpiStrip`)
- Change: surface fill, 1 px line border, 12 px radius, the reference paddings, mono 16 px titles. No shadow at rest, no hover glow. `sub` stays in its tooltip. No JSDoc above `Block` or `Verdict`.
- Done when: at 375, 768 and 1440 px cards have a border and no shadow, titles are mono 16 px; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
- Changed from the plan: the rest shadow is removed at the token: Tailwind builds `shadow-1` from the `@theme` value, so a per-theme override cannot reach it, and `--shadow-1` is now none. That clears the 24 static blocks that use it. The filter panel also loses its static `shadow-2`; hover and overlay shadows stay. Card and grid gaps are 18 px. The answer card question stays in Inter at 13 px, since it is a sentence. `sub` is still a visible line under the title: moving it into a tooltip belongs to the frontend-quality task, and this task did not undo it.

## [x] 7. Bars and chips

- Agent: dataviz-designer
- Files: `frontend/src/components/scout/dash.tsx` (`BarList`, `PairBars`, `RefLegend`, `Seg`), `frontend/src/components/scout/rate.tsx`, chip and badge classes
- Change: bar fill in the accent, pill track, 8 px tall. Pressed `Seg` and chips take the reference chip style. The hatch for thin rates stays, so the legend text does not change.
- Done when: at 375, 768 and 1440 px bars are 8 px pills in the accent, the hatch still marks thin rates; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
- Changed from the plan: the track is set once by token (`--track` on `--raised` for VALORANT), so every bar picks it up. The same pill shape reaches the bars in `viz.tsx`. The thin hatch is now drawn in the accent at 0.5, in the bars and in the legend swatch; the legend text is unchanged. Chips in `filter-panel.tsx` and `Seg` are mono 500 12 px pills, 4 px 8 px. Unpressed chips keep the `--input` border, because the reference line colour (`#1f1f23` on black) misses 3:1 for a control edge. The "Their habit" badge on Spots is 600 11 px, 2 px 7 px. `CountUp` is removed from `rate.tsx`: numbers counting up on load break `rules.md` §5 and are in the Left out list. Old JSDoc on the edited components is removed.
- After review: unpressed filter chips now use the `--input` border too; before, `--border` (about 1.2:1 on the card) was used, and the earlier note claimed `--input`. Chips and `Seg` take `outline-offset-2`, so the red focus ring shows apart from the red pressed border. The heat cell hatch and its legend in `viz.tsx` are drawn in `--input`, since the new `--track` hid them.

## [x] 8. Light theme and print check

- Agent: layout-designer
- Files: `frontend/src/index.css` (light blocks, `@media print`), `frontend/src/report-editor.css`
- Change: check every token pair at 4.5:1 for text. The print sheet stays white with no canvas and no shadow. Check `/sheet` in the print preview. Final comment sweep over every file the design tasks touched.
- Done when: light theme passes contrast at 375, 768 and 1440 px; print preview of `/sheet` is white with no canvas; no added comments.
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`, `npm --prefix frontend run e2e`
- Changed from the plan: six light pairs missed 4.5:1 (3:1 for the control border) on `--raised`, `--background` or the tint. Light now uses `#c32f3e` for `--brand`, `--accent-text` and `--side-1`; fills keep `#d93445` through `--primary`. Also `--positive` `#177645`, `--side-2` `#0b7664` and `--ink-8` `#7c8593`; every text pair now reaches 4.5:1 and the control border 3:1 on every light surface. The sheet in `report-editor.css` keeps its own palette copy, so its VALORANT light and dark blocks get the same values. Print: e2e `light sheet prints` and `dark sheet prints` pass, and the canvases are hidden by the existing print rule. Full e2e run: 141 passed, 4 skipped (skipped before this change). Comment sweep over the whole change: no added comment lines.
- After review: light `--primary` is `#c32f3e` too, in `index.css` and on the sheet: `text-primary` is used as text on the page background, where `#d93445` is 4.1:1. White on `#c32f3e` is 5.4:1. Only `--chart-1` keeps the reference `#d93445`.

## Left out

- Hover glow and the pointer star: `rules.md` §2 and item 29.
- Top bar glow, blur and pull to the pointer: glass, and motion that is not a response to an action.
- Film grain: decorative noise.
- Load-in rise, card reveal on scroll, count-up and split-flap numbers, letter rise: §5.
- Backdrop and horizon motion, splash drift and parallax: §5.
- The soft shadow under every card at rest: item 5. The border carries the edge.
- The 3 px accent strip under the header: no decorative strips.
- The 104 px header bottom pad: the header is on every page.
- Uppercase tab labels: sentence case.
- The "how to read" line: hints stay in tooltips.
- The reference's prose comments in `looks.css` and `ui.js`.
- The "Scout" name, the logo tiles, the Design panel, presets and Ctrl K.
- The circle theme transition: decorative.
