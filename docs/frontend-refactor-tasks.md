# Frontend refactor tasks

Branch: `refactor/frontend-quality`. Scope: the application refactor changes `frontend/src` of this app only. Its verification files are in scope too: `frontend/e2e/`, the Playwright configs, `frontend/package.json` scripts and `frontend/.gitignore`. The captured screenshots are never committed.

Groups 1 to 7 are refactoring: pages look and behave the same, checked against the baseline from task 0.5. Group 8 holds the two tasks that change behavior; each ships as its own commit with its own test.

Rules for every task:

- No code comments. Keep tool directives (`oxlint-disable`, `@ts-expect-error`).
- Never edit `src/routeTree.gen.ts` or `src/api/generated.ts` by hand. Regenerate them.
- No new packages. State goes in zustand (already installed) or the URL.
- Files shared with the LoL app stay untouched in this branch: `report-editor.tsx`, `report-store.ts`, `report.tsx`, `error-screens.tsx`, `map-zoom.tsx`, `section.tsx`, `heat-layer.tsx`, `pixel-field.tsx`, `intro.tsx`, `about.tsx`, `team-tag.tsx`, `theme-toggle.tsx`, `player-flag.tsx`, `lib/flags.ts`, `lib/rate.ts`, `lib/team-tag.ts`, `lib/utils.ts`. Changes to them are listed under "Later, in both apps" and need their own branch in both repos.
- Stop the dev server before each commit and push. It regenerates `routeTree.gen.ts` while the pre-commit hooks run, and the hooks then fail.
- After each task: `npm run lint`, `npm run build`, `npm test`. After each group: `npm run e2e`, then `npm run e2e:visual` (task 0.5).
- One commit per task, pushed to this branch.

## 0. Sync and baseline

`origin/feat/design-system` has 25 commits that this branch lacks, and this branch has 29 of its own. The 25 rewrite `report-editor.tsx` (drag with dnd-kit), `filter-panel.tsx`, `report.tsx`, `sheet.tsx`, `maps.utility.tsx` and most routes.

- [x] 0.1 Inventory the whole worktree with `git status --short`, not a fixed list. Sort every entry into one of three lists:
  - Intended work in progress: the modified `shell.tsx`, `pixel-map.tsx`, `main.tsx`, `index.css`, `motion.css`, `__root.tsx`, `routes/index.tsx`, `e2e/start.spec.ts`, `package-lock.json`, `AGENTS.md`, and the untracked `routes/teams.tsx`, `components/scout/team-badge.tsx` and this file.
  - Generated: `src/routeTree.gen.ts`. Never merge it by hand.
  - Unrelated: the design kit copied by `sync-kit.sh` (`rules.md`, `docs/design-agents.md`, `.claude/`, `.junie/`). Leave them out of this branch's commits.
- [x] 0.2 Commit the intended work in progress, untracked files included, as its own commit(s) before the merge. If a part is not ready, stash it with `git stash push --include-untracked -- <paths>`, never a plain `git stash`.
  - [x] Regenerate `routeTree.gen.ts` first and commit it with `routes/teams.tsx`, in the same commit. The router generator runs only inside Vite (there is no `tsr` CLI here), so regenerate with `npx vite build`, not `npm run build`: that one runs `tsc -b` first and fails on the missing `/teams` route.
  - [x] Before merging, `git status --short` shows nothing for `routeTree.gen.ts` (and nothing else tracked). Stop the dev server first, or it rewrites the file again.
- [x] 0.3 Merge `origin/feat/design-system`.
  - [x] If `routeTree.gen.ts` conflicts, take either side (`git checkout --theirs`), run `npx vite build` to regenerate it, then `git add` it. Never edit the conflict by hand.
  - [x] Only after that, run `npm run build` (type-check and bundle).
- [x] 0.4 Run lint, build and unit tests. Re-check every task below against the merged code; strike out tasks that no longer apply, with the reason.
  - The merge brought `components/scout/answers.tsx`: it has a local `title`, reads `useTeamNames` and `sumRate`, and is in scope for 2.1, 2.2 and 2.4.
  - `/sheet` and `/method` now redirect to `/report` and `/accuracy`; the baseline captures `/report` and `/accuracy` once instead.
  - The merged API answers carry `scope` (export version 33): the e2e runs need an API built from the merged backend.
- [x] 0.5 Baseline, after the merge and before any refactor commit:
  - [x] e2e setup: the API on port 8200 (`uv run val-scout serve`), the app on port 5174 or `E2E_BASE_URL`, and on Windows `CHROME` set to the local Chrome (`playwright.config.ts` defaults to `/usr/bin/google-chrome-stable`).
  - [x] Fixed routes and search params: `/`, `/report`, `/spots`, `/players`, `/habits`, `/overview`, `/veto`, `/counters`, `/matchup`, `/operator`, `/maps/utility`, `/accuracy`, `/about`, `/teams` (`/sheet` and `/method` redirect to `/report` and `/accuracy`), each with one fixed `team` and `window`.
  - [x] Data: there is no synthetic dataset. `e2e/fixtures.ts` caches the live API's aggregated answers once per run; take the baseline and every comparison from the same API build, or the numbers differ for reasons outside the refactor.
  - [x] `e2e/baseline.spec.ts`: one `toHaveScreenshot` per route, width (375, 768, 1440) and theme (dark, light), full page, `animations: 'disabled'`, reduced motion on.
  - [x] The right state before each screenshot: `toHaveScreenshot` waits for a still image, not for the data, so a loading screen could become the reference. Before each screenshot, assert one route-specific result that is only there once the answer has rendered: a populated row, a verdict line, or the route's expected empty-state message. Also assert that no `aria-label="Loading"` element and no `role="alert"` (error notice, "API not reachable") is on the page, unless that exact notice is the route's expected result for its fixed params. A missing result then fails the capture instead of becoming the reference.
  - [x] Exact comparison: pass `threshold: 0` and `maxDiffPixels: 0` to every `toHaveScreenshot`. The defaults let small colour changes through, and this refactor promises no visual change at all.
  - [x] Opt-in, never part of `npm run e2e`: a fresh checkout has no references, so ordinary runs must not find this spec.
    - [x] `playwright.config.ts` adds `testIgnore: 'baseline.spec.ts'`.
    - [x] `playwright.baseline.config.ts` reuses the main config with `testMatch: 'baseline.spec.ts'`, `testIgnore: []` (an inherited `testIgnore` would still exclude the spec, whatever `testMatch` says) and `snapshotPathTemplate` pointing to `e2e-baseline/`.
    - [x] `package.json` script `e2e:visual`: `playwright test -c playwright.baseline.config.ts`.
    - [x] Check discovery before the first capture: `npm run e2e -- --list` does not list `baseline.spec.ts`, and `npm run e2e:visual -- --list` lists it, with every route, width and theme.
  - [x] Where the references live: Playwright clears `test-results/` at the start of every run, so the references go in `frontend/e2e-baseline/`, added to `frontend/.gitignore` (the screenshots show GRID aggregates and never go into git). Current captures and diffs stay in `test-results/`.
  - [x] A repeatable backdrop: `pixel-map.tsx` draws random contours on layout (`Math.random`) and paints at the current time (`performance.now`). In the spec, before each page loads:
    - [x] Before `page.goto`: `page.clock.install({ time: new Date('2026-12-01T11:59:00Z') })`, then `page.clock.pauseAt(new Date('2026-12-01T12:00:00Z'))`. The installed clock keeps running, so the pause time must be later than the install time; pausing at the install time can be a rewind, which Playwright rejects. This fakes `Date`, `performance.now`, timers and `requestAnimationFrame`, draws the backdrop at the same instant however long the page takes to load, and fixes the report date (`TODAY` in `report.tsx`). If a page waits on a timer, move it on with `page.clock.runFor(...)` by a fixed amount.
    - [x] `page.addInitScript` replaces `Math.random` with a seeded generator (mulberry32, seed 67), so the contours and rises are the same on every run.
  - [x] Capture with `npm run e2e:visual -- --update-snapshots`. Then run `npm run e2e:visual` twice more on the unchanged code: both runs must pass before the baseline counts. If one does not, find the remaining source of change and fix the harness, not the tolerance.
  - [ ] After each group, run `npm run e2e:visual`. Any pixel difference is a bug in the refactor, unless the task says otherwise.
  - Harness additions found while making two runs pass: the seed resets on every `resize` (a full-page shot resizes the page and the backdrop redraws), the spec waits until no request is open and every image and CSS background is decoded, and the baseline config launches Chrome with `--disable-checker-imaging --disable-gpu --disable-gpu-rasterization --force-color-profile=srgb --disable-lcd-text`. `/report` and `/matchup` get `opponent`. The reference for `/spots` at 375 in light comes from a run in full order (it differs by 4 corner pixels when it runs alone).

## 1. Delete unused code

- [x] 1.1 Before each removal, grep `src` and `e2e` (`.ts` and `.tsx`) again for the name.
- [x] 1.2 `components/scout/viz.tsx`: remove `Segmented`, `BarRows`, `VerdictBand`, `Limited`, `TableWrap`, `CompareBars`, `KpiStat` and its `KpiStrip` (routes import the one in `dash.tsx`).
- [x] 1.3 `components/scout/dash.tsx`: remove `RefLegend` and `OperatorImage`.
- [x] ~~1.4 `components/scout/pickers.tsx`: remove `MapSelect`.~~ Already removed by the merge.
- [x] 1.5 Two components are named `HeatLegend` (`viz.tsx`, `heat-layer.tsx`). Rename the one in `viz.tsx` to `HeatCellLegend` and update `players.tsx` and `veto.tsx`.

## 2. Shared helpers

- [x] 2.1 `lib/api.ts`: move `ok()` from `routes/index.tsx`. Replace every `x.data?.status === 200 ? x.data.data : undefined` in files of this app (about 40 places).
- [x] 2.2 `lib/format.ts`: add `title()` (first letter upper case) and `norm()` (lower case letters only).
  - [x] Replace the local `title` copies (`index`, `operator`, `players`, `report`, `spots`, `maps.utility`, `page-filters`, `counter-lines`, `answers`; `sheet` has none after the merge) and the inline ones in `habits`, `matchup`, `dash`.
  - [x] Replace `norm` in `maps.utility`, `players`, `agent-icon`, `val-assets` and the two inline copies in `spots`.
- [x] 2.3 `lib/rates.ts` (not the shared `lib/rate.ts`): `rate(x, n, unit)` builds a `Rate` with `thin: n < 8`. Use it in `sumRate`, `casts` in `maps.utility.tsx` and the empty rate in `matchup.tsx`. Add a test.
- [x] 2.4 `components/scout/use-teams.ts`: one team lookup hook. Replace `useScouting`/`useTeamOptions` in `shell.tsx` and `useTeamNames` in `pickers.tsx`. `useReportMeta` in the shared `report.tsx` keeps its own lookup for now.

## 3. Split `shell.tsx`

- [x] 3.1 `lib/nav.ts`: move `FEATURED`, `NAV`, `TABS`, `UNSCOUTED`, `OPEN_PATHS`. The `tools` list of `NotFound` in `main.tsx` reads `FEATURED`.
- [x] 3.2 `lib/saved-team.ts`: `getSavedTeam()` and `saveTeam()`. The effect in `AppShell` and `beforeLoad` in `__root.tsx` use them; `TEAM_KEY` leaves the shell.
- [x] 3.3 `components/scout/horizon.tsx`: move `Horizon` and `BAYER`.
- [x] 3.4 `components/scout/page-head.tsx`: move `PageHead`, `ART`, `FADE`, the KPI list and `Status`. Routes import `PageHead` and `Status` together today, so both move in one step. Update every route import.
- [x] 3.5 Move `useChooseTeam` and `useTeamOption` next to the hook of 2.4.
- [x] 3.6 End state of `shell.tsx`: `AppShell`, `NavLinks`, `TeamCard`, `Brand`, `Page`. No other export.

## 4. State in zustand stores

- [x] 4.1 `lib/theme.ts`: a `useTheme` store that sets `data-theme`. The shared `ThemeToggle` stays as it is; `Horizon` and the backdrop read the theme from the store's subscription to `data-theme`, replacing their two `MutationObserver`s.
- [x] 4.2 Team dialog: move the ask/open state of `TeamDialogProvider` into a store. Remove the context, `useCallback`, `useMemo` and the `teams` prop passed from `AppShell`. `TeamPicker` mounts once in `AppShell`.
- [x] 4.3 `lib/use-media.ts`: `useMedia(query)` on `useSyncExternalStore`. Replace `useNarrow` in `filter-panel.tsx` only. `pageSize()` in `team-picker.tsx` moves in 8.1, because using it there changes behavior.
- [x] 4.4 Keep team, window and filters in the URL search params. Do not copy them into a store.

## 5. Pure logic out of components, with tests

- [x] 5.1 `lib/window.ts`: move `splitWindow` and `rangeKey` from `filter-panel.tsx`; add cases to `window.test.ts`.
- [x] 5.2 `lib/utility-marks.ts`: move the cell-to-mark grouping from `maps.utility.tsx`; add a test.
- [x] 5.3 `lib/map-labels.ts`: move `placeLabels` and `placeTags` from `map-view.tsx`; add a test for overlap and edge clamping.
- [x] 5.4 `lib/agents.ts`: one agent filter (`matchesAgent(rowAgent, picked)`) for `spots.tsx`, `players.tsx` and `maps.utility.tsx`.

## 6. Split large components

- [x] 6.1 `page-filters.tsx`: move field building to a `useFilterFields(keys, …)` hook; the component only renders `FilterPanel`.
- [x] 6.2 `filter-panel.tsx`: move `Games` (the window fields) to `window-fields.tsx`.
- [x] ~~6.3 `pickers.tsx`: `useWeaponRounds` uses `useQueries` over `WEAPONS` instead of five hand-written `useOperator` calls.~~ Already one call since the merge: it reads the `weapons` list of a single Operator answer.

## 7. Backdrop: universal engine with swappable scenes

`components/scout/pixel-map.tsx` no longer draws pixels: it draws the contour waves behind the app. One 350-line effect mixes the canvas setup, the frame loop, input, theme colours and the wave drawing. Split it so the canvas part can run any scene. A later scene will show "67" numbers floating left to right. This group changes nothing on screen.

- [x] 7.1 Rename: `components/scout/pixel-map.tsx` becomes `components/scout/backdrop/backdrop.tsx`, and `PixelMap` becomes `Backdrop`. Update `main.tsx`.
- [x] 7.2 `backdrop/scene.ts`: the scene contract.
  - [x] `SceneContext`: `ctx`, `canvas`, CSS width and height, `dpr`, `colours` (`ink` from `--foreground`, `brand` from `--brand`, as RGB), `light`, and `pointer` (`x`, `y`, `on`, mouse only).
  - [x] `Scene`: `layout(c)` on start, resize and theme change; `frame(c, now, dt)` per tick; `dispose()` optional.
- [x] 7.3 `backdrop/engine.ts`: everything that is not drawing, moved out of the effect unchanged.
  - [x] Canvas size and `devicePixelRatio`; colour reads with the `rgb` helper.
  - [x] Frame loop: `requestAnimationFrame`, 30 FPS cap, skip while `document.hidden`, `dt` capped at 100 ms.
  - [x] Reduced motion: one still frame, no loop, no pointer; restarts when the setting changes.
  - [x] Listeners: resize, mouse `pointermove`, `pointerleave`, theme change (the `useTheme` store of 4.1).
  - [x] `setScene(scene)`: disposes the old scene, runs `layout` on the new one, then draws one frame at once. With motion on, the loop goes on; with reduced motion, that one frame is the still image, and no loop starts.
  - [x] Cleanup removes every listener and stops the loop.
- [x] 7.4 `backdrop/scenes/contour.ts`: the current waves as a `Scene`: `CELL`, `GAP`, `RISE`, `LIT`, `wave`, `rise`, `stamp`, `trail`, `fill`, `lines`, `glide` and the heat fade. The cursor glide stays here because it belongs to this look.
- [x] 7.5 `backdrop/engine.test.ts` with a fake canvas and fake `requestAnimationFrame`:
  - [x] With reduced motion on, `setScene(b)` then `setScene(a)` calls `b.frame` and `a.frame` once each, without a resize, and never calls `requestAnimationFrame`.
  - [x] With motion on, `setScene` calls `dispose` on the old scene and the loop keeps one pending frame, not two.

## 8. Behavior changes, one commit each

- [x] 8.1 Team picker follows resizes: `pageSize()` in `team-picker.tsx` reads `useMedia('(min-width: 480px)')` from 4.3, so the page size changes from 4 to 9 cards when the window crosses 480 px. Clamp the current page. e2e test: open the dialog at 470 px, widen to 490 px, expect 9 cards and a valid page; narrow back, expect 4. `team-picker.tsx` is not shared, so this stays in this app.
- [x] 8.2 Numbers scene and Konami code: one task, built only when the floating "67" drawing is designed. Built on request before a design: a first look (pixel-font "67" marks drifting right, ink with one in five in brand), tuned by the constants at the top of `numbers.ts`.
  - [x] `backdrop/scenes/numbers.ts`: the "67" scene, drawn with the same reduced-motion rule (one still frame).
  - [x] `backdrop/store.ts`: zustand `useBackdrop` with `scene: 'contour' | 'numbers'` and `toggle()`; `Backdrop` calls `engine.setScene` on change. Not saved between visits.
  - [x] `lib/konami.ts`: `konamiStep(progress, key)` (pure: up, up, down, down, left, right, left, right, B, A; `B` and `A` in any case; a wrong key resets to zero, or to one if it is `ArrowUp`; an extra `ArrowUp` after the first two keeps the progress at two) and `useKonami(onDone)` (one `keydown` listener on `window`, ignoring keys typed in `input`, `textarea`, `select` and `contenteditable`).
  - [x] `lib/konami.test.ts`: the full code completes; a wrong key resets; up, up, up, down, down, … still completes; the typing guard rejects inputs and editable text.
  - [x] e2e: the code switches to the numbers and back, with reduced motion on and off; typing the code into a search box does nothing.

## Later, in both apps

Each needs the same change in the LoL repo, on its own branch, after this one is merged.

- `error-screens.tsx`: `setApiDown` as a zustand store like `useEditMode`.
- `report.tsx`: `useReportMeta` uses the team hook of 2.4 (move the hook to a shared file first).
- `report-editor.tsx`: one store per draft key in place of the `useState` copy, the `latest` ref and three contexts; then split into `editable.tsx`, `board.tsx`, `own-block.tsx` and `outline-panel.tsx`. Re-read the merged dnd-kit version first.
- `theme-toggle.tsx`: write through the `useTheme` store of 4.1.

## Done when

- Every box in groups 0 to 8 is ticked, or struck out with the reason.
- Lint, build, unit and e2e tests pass.
- `npm run e2e:visual` passes against the 0.5 baseline after groups 1 to 7.
