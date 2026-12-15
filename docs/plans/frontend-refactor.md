# Frontend refactor plan (VALORANT)

Scope: `frontend/` of this repo: refactoring, splitting overloaded files and fixing bugs, plus the backend fixes those bugs wait on. New features (new report logic, contract additions, widgets) are not part of this plan (owner, 2026-12-14). Plan v6, 2026-12-13, after three Junie reviews (the first ran two passes; the third on performance) (log in `docs/jetbrains.md`) and a Claude Code review of v5. Only change made so far: unneeded comments removed (step 0). Every other step is a proposal. Line numbers are after step 0.

Baseline: `tsc -b` clean, `npm test` 49 tests in 14 files pass, `npm run lint` 76 warnings (71 `only-export-components`), `npm run build` passes.

CI (`.github/workflows/ci.yml`) runs lint, build and unit tests for `frontend/`, not e2e. The e2e suite needs the API over the licensed GRID data, which never leaves the machine, so it stays local. Every pull request states its local e2e result (command, base URL, passed and failed counts). A CI smoke run against a mocked API is possible later and is not part of this plan.

## Findings

### Bugs (fix first, each with a test)

| # | Bug | Where |
| -- | -- | -- |
| [x] B1 | Role share denominator: every player adds their `maps.n` (the team's maps), so a substitute counts as if they played every map and role shares come out too low | `routes/players.tsx:64-70` |
| [ ] B2 | The Utility "player" filter keeps abilities by `top_player`, then still draws every player's casts; a second caster of the same ability disappears from the list | `routes/maps.utility.tsx` row filter and `points` |
| [x] B3 | Side, agent, player and ability filters narrow the map and the list but not the verdict and KPIs above them (an attack-only map under a defence sentence); on Utility the side filter leaves the list unchanged too. Check first whether the verdict is built on the server (lane D) | `routes/spots.tsx`, `routes/maps.utility.tsx` |
| [x] B4 | `sameCut` treats two windows with the same map count as the same window, so the head can name the wrong window. Its doc comment says this is meant: confirm with the author before changing it | `components/scout/page-filters.tsx:26` |
| [x] B5 | Matchup says "your team has no maps" for every `invalid_opponent`, also for a self-match or Last N | `routes/matchup.tsx` `noMaps` |
| [x] B6 | Head to head shows the side-by-side spots only for maps with a counter hit | `routes/matchup.tsx` `hitMaps` |
| [x] B7 | Start: "no finding" shows before the Operator timing request has answered (`pending` leaves it out) | `routes/index.tsx` `Start` |
| [x] B8 | No default map (a failed overview, or a window with no maps) leaves Spots and Utility blank and Start tiles loading forever | `page-filters.tsx:54`, `routes/spots.tsx`, `routes/maps.utility.tsx`, `routes/index.tsx` tiles |
| [x] B9 | Partial totals shown as whole: Start's "Maps won" and "Rounds won" (answers and the Maps tile) and the report's analysed rounds sum published rows only and do not say rows were left out (Overview does) | `components/scout/answers.tsx`, `routes/index.tsx` `MapsTile`, `routes/report.tsx`, `dash.tsx` `sumRate` |
| [x] B10 | `useYourTeamOff` is `ready` on any HTTP answer; on a 429 the remembered team fills in unchecked. With storage blocked, "My team is not in the data" does nothing | `page-filters.tsx:38`, `team-picker.tsx` `NeedOpponent`, `useMyTeam` |
| [x] B11 | Search boxes show no focus ring. The team list input has none at all; the team picker and filter inputs put it on the parent label (`focus-within`), which the team reports as not visible: check in a browser | `team-list.tsx:31`, `team-picker.tsx:33`, `filter-panel.tsx:108` |
| [x] B12 | Veto says "your team bans first", but the plan's first step is the scouted team (`VetoWho.team` first in `backend/.../services/veto_plan.py`) | `routes/veto.tsx:109` |
| [x] B13 | Report drafts: storage full or blocked loses them silently; applying a template replaces notes and boards with no undo; a template carries x/n badges copied from another team's report; edited text is saved only on blur, so closing the tab while typing loses it | `lib/report-store.ts` `write`, `components/scout/report-editor.tsx` `Editable`, template apply |
| [x] B14 | Start answers: the utility rate counts rounds on that agent and side, not all team rounds; the "after 20 s" rate is built as the complement but keeps the "before" confidence range; defence-only holder timing is worded as both sides and tied to one player; a failed or thin answer reads as "no data"; card links drop the map they were built on, so the page opened can show another map | `components/scout/answers.tsx`, `start-blocks.tsx` `SureCards`, `routes/index.tsx` |
| [x] B15 | Recent window chips overwrite the map's own greyed reason and call dropped maps "games" | `components/scout/window-fields.tsx` `lastChoices` |
| [x] B16 | Map heat view has no keyboard access; past 60 marks the dots leave the tab order; table-row pinning is mouse only | `components/scout/map-view.tsx`, `routes/spots.tsx` |
| [x] B17 | Filter menus use plain `keepPreviousData`, which skips the team-aware placeholder of `ScoutClient`: after a team switch the menus show the previous team's opponents and counts for a moment | `components/scout/page-filters.tsx` `useFilterFields`, `lib/query.ts` |
| [x] B18 | An error that names the `against` team can remove `opponent` instead when both are set | `components/scout/error-screens.tsx` `CUTS`, `ErrorNotice` |
| [x] B19 | The intro keeps its animation frame loop running after it hides (~10k cells a frame at 1080p until reload), and a late image load can start a second loop | `components/scout/intro.tsx` |
| [x] B20 | A map change keeps the previous map's answer as placeholder (`teamsOf` ignores the map), so the new minimap draws the old map's spots until the answer arrives | `lib/query.ts` `teamsOf`, `routes/spots.tsx` |
| [x] B21 | Operator pins and hover survive a map change | `routes/operator.tsx` `Timing` |
| [x] B22 | The report cover reads "0 rounds" when every map's rounds are hidden (`sumRate` drops hidden rows); the note lists the maps, but the zero is false. Found by Junie Lite | `routes/teams.$team.report.tsx:174`, `components/scout/totals.ts` |
| [x] B23 | Matchup's "biggest mark: N rounds" scale hint has no x/n. Found by Junie Lite | `routes/teams.$team.matchup.tsx:110` |
| [x] B24 | Heat and mark legends show the largest count without its sample size. Found by Junie Lite | `components/scout/map-view.tsx:143,152` |
| [x] B25 | Matchup says how many spots are unmatched without the total checked. Found by Junie Lite | `routes/teams.$team.matchup.tsx:284` |
| [x] B26 | Overview totals read "none in this window" when every map's counts are hidden (`sumRate` drops hidden rows). Found in lane 4G | `routes/teams.$team.overview.tsx`, now `components/scout/overview-body.tsx` |

B17 and B20 share one rule and are fixed together: keep the last answer as placeholder only when team, opponent, against and map all match (`teamsOf` adds `params.map`); filter menus drop `keepPreviousData` and get that default. A map change then shows loading instead of the old map's spots, the same choice `ScoutClient` already makes for a team change.

### Performance

Measured with `vite build --sourcemap` (sizes per module in the entry chunk) on 2026-12-13; the rest from reading the code, checked against Junie round 3. Routes are split per file (`autoCodeSplitting`), so anything the shell imports lands in the entry chunk.

| # | Problem | Cost | Fix |
| -- | -- | -- | -- |
| [x] P1 | `shell.tsx` imports `LICENCE` and `riotNotice` from `components/scout/report.tsx`, which imports the report editor: dnd-kit and the editor load on every page | Entry chunk 736 kB (240 kB gzip); dnd-kit 44 kB, `report-editor.tsx` 31 kB, `report.tsx` 5 kB of it | Move the two strings to `lib/notices.ts`; check the entry shrinks. |
| [x] P2 | `motion` for the nav indicator (`shell.tsx`), one list (`team-list.tsx`) and `MotionConfig reducedMotion="user"` (`main.tsx`) | `motion-dom` 118 kB plus `framer-motion` 15 kB in the entry | CSS transitions for the indicator and the list, inside the existing `prefers-reduced-motion` blocks (`motion.css`, `index.css:294`), so reduced motion still holds once `MotionConfig` goes; then drop `motion`. |
| [x] P3 | `report-editor.css` imported in `main.tsx` | 17.6 kB of CSS on every page | Import it from `report-editor.tsx`, so it ships with the report chunk. |
| [x] P4 | Backdrop canvas (`backdrop/engine.ts`, `scenes/contour.ts`) redraws full screen at device pixel ratio up to its FPS cap for as long as the page is open; the first pointer move can stamp one point 1,000+ times | Continuous CPU and GPU on laptops | Stop when idle, cap resolution, fix the stamp count |
| [x] P6 | `main.tsx` reveal MutationObserver runs `querySelectorAll` over the whole document on every DOM change (tooltips, hover rows) | A full scan per mutation batch | Move it to `lib/reveal.ts`; observe added nodes only; unobserve removed ones. |
| [x] P7 | `/filters` is asked with three keys for the same answer: no params (`usePageWindow`, `useScouting`), `{ window: undefined }` (hashes as `{}`, not as no params) and `{ window: meta }` | Extra requests per page | One key: drop undefined params before calling the hooks |
| [x] P8 | Request waterfall on map pages: `/filters` then overview then the page answer then the map outline | Four round trips before the map draws | Prefetch overview and outline in the `$team` layout loader (needs the team in the path) |
| [x] P10 | Utility row hover rebuilds the marks and repaints the heat canvas | ~68k pixels per hover on a 520 px map | Hover changes highlight only; repaint on data change |
| [x] P12 | Flag SVGs: `public/flags/mx.svg` 85 kB, `es.svg` 81 kB, drawn at 16 x 12 px | 166 kB for two tiny flags | Optimise with svgo or use small PNGs. Phase 0 used 64 x 48 renders of the original flags, about 1.5 kB each. |
| [x] P13 | The generated client resolves a 429 or 5xx as a value, so it is cached as a success: for the 5-minute default `staleTime`, and for good on the outline, which asks with `staleTime: Infinity` (`map-view.tsx:94`, `minimap.tsx:22`, `answers.tsx:68`, `routes/index.tsx:52`). `retry: 1` never fires, since nothing throws | Recovery waits 5 minutes, or a reload for the outline | `staleTime` as a function in `main.tsx`: the default for a 200, `0` otherwise. One exported `staleUnlessOk(ms)` in `lib/query.ts`, used by the outline calls with `Infinity`. Phase 0 (lane P) added `staleUnlessOk` and the `main.tsx` default; the four outline callers move in Phase 1. |
| [x] P14 | 10 dependencies never imported: `ai`, `@ai-sdk/react`, `react-markdown`, `remark-gfm`, `recharts`, `d3-scale`, `d3-scale-chromatic`, `simpleheat`, `zod`, `class-variance-authority` (and the matching `@types`). `cn` stays: `lib/utils.ts` re-exports it | Install and CI time, audit noise; not bundle size | Remove from `package.json`. |

The intro loop (former P5) is B19. The pin reset during render (former P11) is `usePin` under Duplicated rules.

Starting request counts with a cold cache, from Junie round 3 (estimates): Start about 18, Operator 10, Utility 10, Spots 9, Report 5 plus one per map.

### Type escapes

- `as never`: 28 at the start of Phase 3; 16 left after #59 and #61; 0 outside tests after Phase 4 (#64, #66, #67)
- `__root.tsx:12` `team: undefined as unknown as string`: gone with the team in the path (N2).
- `eslint-disable-line react-hooks/exhaustive-deps`: none left (`team-picker.tsx` in #58, `intro.tsx` and `start-blocks.tsx` in #61, all through `useEffectEvent`).
- Casts on endpoint shapes in `lib/use-no-map.ts` go with orval `override.query`. Owner decision 2026-12-14: Phase 4 takes `frontend/orval.config.ts` and regenerates `frontend/src/api/generated.ts` (no backend or contract change).

### Code quality, by principle

Six headings, `frontend/` only: DRY, god objects, single responsibility, tight coupling, naming, dead code. The rows not ticked come from a read-only audit on 2026-12-14 (lines as on `refactor/frontend-quality` at `4d92138`, before lane S). **Owner** is the lane that does the row: R and M in Phase 3, 4 in Phase 4. X (#60) added the helpers for the DRY rows `live`, `capitalise`, `errorOf`, `teamFromPath` and the asset URLs; those rows stay open until Phase 4 moves the callers. A row in a file that lane S changed is rechecked after #58 merges.

Every split keeps the original module and its public exports where importers find them today, so a split never edits another lane's files. Importers move to the new paths in Phase 4, when every lane is merged. The splits also aim at the 72 `only-export-components` warnings: each new file exports components only or helpers only.

#### DRY: one rule, one place

| Rule | Where | Fix | Owner |
| -- | -- | -- | -- |
| [x] Default window | `usePageWindow`, `useScouting`, `useStart`, `components/scout/report.tsx`, `page-filters.tsx` | One `usePageWindow` on the API's `scope.window` (N1). Start's `all` and Veto's unset window are deliberate and stay. | N |
| [x] Default map | `useMapOrDefault` (`pickers.tsx`), `usePageMap` (`page-filters.tsx`) | Same ranking; Start tiles on `usePageMap` (N1). Answers keeps its own rule (busiest Operator map) on purpose. | N |
| [x] Side words | `SIDE`, `sideName`, `noteName` and inline ternaries | `sideWord(side)` in `lib/format.ts` (Phase 0). Every caller moved in Phase 1 except three inline copies in `routes/teams.$team.habits.tsx`. | M |
| [x] Agent portrait path | Utility, Spots, Operator, Report | `portrait(agent)` in `lib/val-assets.ts` | A, C |
| [x] Pin reset during render | Spots, Utility | `usePin(deps)` in `lib/use-pin.ts` | A |
| [x] Buy labels | Operator, Overview | One `BUY` in `lib/format.ts` | A |
| [x] Strongest side | Start `useOperatorCard` and `OperatorTile` | One helper, local to Start | B |
| [ ] Published and has rounds | `!hidden && n > 0` inline 9 times: `dash.tsx:153,155,202`, `report-editor.tsx:80`, `routes/teams.$team.{index:195,matchup:134,operator:88,report:102,veto:64}` | `live(rate)` next to `solid` in `lib/rate.ts` | 4 |
| [ ] Capital first letter | `title`, `mapTitle` (`lib/format.ts:1,5`), `abilityTitle` (`lib/layer.ts:17`), `cap` (`error-screens.tsx:60`), inline in `report/panel.tsx:30`, `lib/window.ts:6`, `agent-icon.tsx:13` | One helper in `lib/format.ts` | 4 |
| [ ] Team slug to name | `teams.find(t => t.slug === x)?.name ?? x` in `page-head.tsx:38`, `report.tsx:17-19`, `routes/teams.$team.utility.tsx:122`, `routes/teams.$team.operator.tsx:48`, `error-screens.tsx:69`, `useVersus` | `useTeamList().name` everywhere | 4 |
| [ ] Error body and 200 check | `{ code, params }` cast by hand in `answers.tsx:34`, `page-head.tsx:92`, `lib/use-no-map.ts:5`, `routes/teams.$team.matchup.tsx:37`; `scopeOf` repeats `status === 200` beside `ok` | `errorOf(res)` and `scopeOf` on top of `ok` in `lib/api.ts` | 4 |
| [ ] Team from a path | Three regexes: `pageOf` (`lib/nav.ts:51`), `teamsOf` (`lib/query.ts:5`), `inPath` (`error-screens.tsx:122`) | One `teamFromPath` in `lib/nav.ts` | 4 |
| [ ] Asset URLs | Built by hand in `dash.tsx:122,132,136,143`, `map-image.tsx:9`, `map-view.tsx:235`, `agent-icon.tsx:13`, `routes/teams.$team.index.tsx:43`, `routes/teams.$team.report.tsx:86,226` | `abilityIcon`, `roleIcon`, `mapImage`, `weaponImage` in `lib/val-assets.ts` | 4 |
| [ ] Percent | `percent` exists; also `pct` (`answers.tsx:165`), `map-view.tsx:211`, `rate.tsx:16`, `counter-lines.tsx:20` | `percent` plus one text helper for the hidden and zero cases | 4 |
| [ ] Side colour | A class in `dash.tsx:102` (`bg-side-1/2`), a CSS variable in `map-view.tsx:52` (`sideColour`) | One `sideTone(side)` | 4 |
| [ ] Theme | `lib/theme.ts`, plus its own state and `localStorage` in `theme-toggle.tsx:6-21` | `useTheme` owns the read and the write; the toggle reads it | 4 |

Not merged: Operator's "held enough" (side counts against `MIN_HELD`) and Report's (a solid per-map rate) are different rules; keep both until someone decides one policy.

#### God objects

| File | Lines | Split | Owner |
| -- | -- | -- | -- |
| [x] `components/scout/report-editor.tsx` | 1110 to 326 | `report/dnd.ts`, `report/board.tsx`, `report/own-blocks.tsx`, `report/page-overflow.ts`, `report/panel.tsx` | C2 |
| [x] `components/scout/filter-panel.tsx` | 354 to 229 | One `Segmented` for `Control` and `FieldBody`; `Select` to `select.tsx` | E2 |
| [x] `main.tsx` | 83 | Reveal observer to `lib/reveal.ts` (P6) | P |
| [x] `components/scout/team-picker.tsx` | 343 to 187 | `team-grid.tsx`, `lib/my-team.ts`, `need-opponent.tsx` (#58) | S |
| [ ] `components/scout/page-filters.tsx` | 222 | Hooks to `lib/page-scope.ts` (#58); then one small builder per field in `useFilterFields` | S, 4 |
| [x] `routes/teams.$team.index.tsx` | 412 | `Start()` fetches six answers, builds the cards and held rows and renders; the file also holds nine tiles. Tiles to `components/scout/start-tiles.tsx`, card building to `lib/start-cards.ts` | M |
| [x] `components/scout/error-screens.tsx` | 206 | Six jobs: `error-copy.ts` (code to words), `error-notice.tsx` (`ErrorNotice` and its "remove this filter" links), `not-found.tsx` (404 panels), `api-down.tsx` (the module-level store and its banner) | M |
| [ ] `components/scout/dash.tsx` | 241 | `layout.tsx`, `icons.tsx`, `bars.tsx`; 16 files import it | 4 |
| [ ] `components/scout/page-head.tsx` | 96 | Team KPIs and the title animation (module-level `lastHeading`) to their own files; the head keeps the layout | 4 |

#### Single responsibility

| Unit | Where | Fix | Owner |
| -- | -- | -- | -- |
| [x] `Utility()` | `routes/teams.$team.utility.tsx:47-190`, about 140 lines: fetch, caster map, row and cell filters, map points with tooltips, verdict sentences, render | `useUtilityView()` returns rows, points and lines; the page renders. Do it before the rest of B2, so the fix has one place | M |
| [ ] `usePageMap` | `page-filters.tsx:56-71` (in `lib/page-scope.ts` after #58): fetches two answers, builds the played table, ranks and picks | Split ranking (pure, unit-tested) from fetching | 4 |
| [ ] `useFilterFields` | `page-filters.tsx:79-218`: every field's choices and words in one hook; at `:213` both arms of the `answer:` ternary are the same object | One builder per field; collapse `:213` | 4 |

#### Tight coupling

| Problem | Where | Fix | Owner |
| -- | -- | -- | -- |
| [ ] Import cycle | `use-teams.ts` imports `TeamOption` from the picker, which imports hooks from `use-teams.ts`; after #58 the type comes from `team-grid.tsx` | Recheck after #58; if a cycle is left, move `TeamOption` to `lib/team-option.ts` | 4 |
| [ ] Shared hook in a component file | `useTeamDialog` (`team-picker.tsx:142`), imported by `error-screens.tsx`, `page-head.tsx`, `routes/teams.$team.matchup.tsx`; it returns `{ teams, ask }` and opens nothing | Move to `use-teams.ts` beside `useTeamList` and `lib/team-dialog.ts`, as `useTeamAsker` | 4 |
| [x] Routes import storage through the picker | `routes/teams.$team.matchup.tsx:14` takes `rememberMyTeam`, `YOURS` and three more from `team-picker.tsx` | Import from `lib/my-team.ts` and the split files (#58); then drop the re-exports | R |
| [x] Storage read in components | `theme-toggle.tsx:17`, `intro.tsx:11-12` | `lib/theme.ts`; `lib/intro-seen.ts` | 4, M |
| [ ] Endpoint shapes known by casts | `lib/use-no-map.ts:5,16-17` (`opponent_maps`, `maps`) | The generated types; cast-free once `override.query` lands (lane D) | 4 |

Checked and clean: no `lib` file imports from `components`, and no route imports another route.

#### Naming

| Name | Where | Fix | Owner |
| -- | -- | -- | -- |
| [x] `opponent` meaning "your team" | Matchup, Veto, Report URLs | `vs` in the URL; the API keeps `opponent` (N3) | N |
| [x] `against` read as `opponent` | `routes/teams.$team.utility.tsx:48,123`, `routes/teams.$team.operator.tsx:31,48` destructure the `against` param as `opponent` and name the display name `against`; `useWeaponRounds(p.opponent)` in `pickers.tsx` | `against` and `againstName` | M |
| [ ] `pickers.tsx` | Holds weapon constants and `useWeaponRounds`; no picker is left | Rename to `weapons.ts`; `useMapOrDefault` moves beside `usePageMap` | 4 |
| [ ] `title`, `norm`, `csv` | `lib/format.ts:3,5,7`; `title` also clashes with many `title` props | `capitalise`, `agentKey`, `splitCsv` | 4 |
| [ ] `lib/rate.ts` and `lib/rates.ts` | One letter apart; `rates.ts` holds one constructor | Move `rate()` into `rate.ts` as `makeRate`; delete `rates.ts` | 4 |
| [ ] Same name, two things | `Note` in `dash.tsx:65` and `routes/teams.$team.index.tsx:28`; `Kpi`'s `against` prop (`viz.tsx:10,29`) is the comparison label, not a team | `StartNote` or reuse the dash one; `baseline` | 4 |
| [ ] `map-labels.ts` | Holds label collision geometry | `label-layout.ts` | 4 |
| [ ] `windowLabel(value, _filters)` | `lib/window.ts:9`: unused parameter | Drop it; edits every caller | 4 |
| [x] Page components | `Method` (`routes/accuracy.tsx:34`), `Brief` (`routes/teams.$team.report.tsx:27`) | `Accuracy`, `Report` | M, R |

#### Dead code

| Dead | Where | Fix | Owner |
| -- | -- | -- | -- |
| [x] `OpponentSelect`, `Minimap`, `CellDots`, `frameUV` | `pickers.tsx`, `minimap.tsx`, `heat-layer.tsx` | Deleted in Phase 1 (A, E) | A, E |
| [x] A whole file | `components/scout/pixel-field.tsx` (46 lines, with `SNOW`): nothing imports it | Delete | 4 |
| [x] Unused exports | `RateBar` (`rate.tsx:28`), `Card` (`section.tsx:17`), `Showcase` (`feature-tile.tsx:8`), `PORTRAITS` (`lib/val-assets.ts:29`); `confident` (`lib/rate.ts:10`) only by its test | Delete (with the test) | M (`Showcase`), 4 |
| [x] LoL leftovers | `error-screens.tsx:20-41`: 11 draft error codes the VAL API never sends (`champion_not_found`, `invalid_draft_action`, `picked_earlier`, `banned_this_game`, `wrong_turn`, `wrong_teams`, `same_team`, `too_many_actions`, `invalid_winner`, `series_over`, `game_incomplete`), the `game_number` cut (`:49`), `REASONS.same_team` and `REASONS.last_with_opponent` (`:57-58`) | Delete; keep `last_window` | M |
| [ ] Unused prop | `games` on `PageHead` and `PageFilters` (`page-head.tsx:28,37,82`, `page-filters.tsx:73,76`): no caller passes it | Drop it; the head reads `scope.maps` | 4 |
| [x] Exported, used only inside | `map-zoom.tsx` (`AREA_ZOOM`, `viewOf`, `AreaButtons`), `heat-layer.tsx` (`HEAT_RAMP`), `pickers.tsx` (`WeaponRounds`), `report-editor.tsx` (`useKept`, `PickBox`), `start-blocks.tsx` (`HeldItem`, `Gap`), `report.tsx` (`WindowList`, `Fact`), `lib/report-store.ts` (`clamp01`), `lib/nav.ts` (`START`, `PAGES`) | Drop `export` (keep it where a test imports the name) | owner of the file: R (`report*`), M (`start-blocks`), else 4 |

#### From the Junie Lite audit of the files above left out (2026-12-14)

`report/*`, `backdrop/**`, `window-fields.tsx`, `filter-panel.tsx`, `map-view.tsx` and the Matchup, Veto, Players and Habits routes; x/n gaps are B24 and B25.

| Principle | Where | Fix | Owner |
| -- | -- | -- | -- |
| [ ] God object | `map-view.tsx:59`: outline loading, layout, view state, interactions and drawing in one component | Data and view state to a hook; the component draws | 4 |
| [ ] Single responsibility | `report/panel.tsx:74`: section editing, block creation and template saving with undo | Template handling to its own hook or file | 4 |
| [ ] DRY | A random-range helper in `backdrop/scenes/contour.ts:12` and `backdrop/scenes/numbers.ts:11` | One shared helper in `backdrop/` | 4 |
| [ ] Tight coupling | Child components read the router in `routes/teams.$team.players.tsx:48`, `habits.tsx:73,91`, `matchup.tsx:64` | Pass data and callbacks from the page | 4 |
| [ ] Dead code | Exported types nothing imports: `Mark` (`backdrop/scenes/numbers.ts:9`), `Glyphs` (`contour.ts:14`), `WindowKind` (`filter-panel.tsx:13`), `MapMode`, `MapSide` (`map-view.tsx:34-35`) | Drop `export` | 4 |

Unused e2e helpers are still unchecked.

### LoL drift

`report-editor.tsx`, `report.tsx`, `report-store.ts`, `filter-panel.tsx`, `error-screens.tsx`, `helpers.ts`, `start.spec.ts`, `report.spec.ts`, `motion.css` differ from the LoL copies; `about.tsx`, `e2e/fixtures.ts`, `e2e/report-print.spec.ts` are still identical. Owner decision 2026-12-14: no shared package. When the VAL frontend refactor is finished, its shared logic is copied into the LoL app (a separate task after Phase 4).

## Navigation: team in the path

Today: `/?team=made-in-brazil`, `/matchup?team=made-in-brazil&opponent=evil-geniuses-2`. The page's subject is a query filter like `side`.

Asked: category first, `/prepare/counters/mib` or `/scout/habits/mib`.

| Shape | Example | For | Against |
| -- | -- | -- | -- |
| A. Category, page, team | `/scout/habits/made-in-brazil` | Reads like the menu | Menu groups are labels: Operator and Utility are in no group, and moving a page between groups breaks saved links. `$team` sits at the leaf of ~12 routes; TanStack Router gives a route only its own and its parents' params (`router-core` `_strictParams`), so the team check is repeated per leaf (a shared guard function works, but every route must call it) |
| B. Team, page | `/teams/made-in-brazil/habits` | One `$team` layout route checks the team, saves it and feeds every page; same shape as the API (`/api/teams/{team}/habits`); changing team changes one segment | Longer |
| C. Short prefix | `/t/made-in-brazil/habits` | As B, shorter | `/t/` means nothing to a coach |
| D. Tag | `/mib/habits` | Shortest | Tags are not unique (GG x4, EG x3, TL x3, AE, SRG, TG x2); a bare `/$team` also collides with `/teams`, `/about`, `/accuracy` |

### Decision: B

```
/teams                              team list
/teams/$team                        Start
/teams/$team/operator               ?weapon&against&map&side&window
/teams/$team/utility                ?against&map&side&agent&player&ability&window
/teams/$team/spots | players | habits | overview | veto | counters
/teams/$team/matchup                ?vs (asks for your team when unset)
/teams/$team/report                 ?vs (optional)
/accuracy  /about                   no team
```

Rules:

- Slug, never tag. Category stays in the menu only.
- Filters stay in the query. Your team stays in `?vs` on Matchup, Report and Veto alike. A `/matchup/$vs` path was considered (Matchup has no content without it) and dropped after review round 1: the picker, the clear button, error recovery and back and forward would all have to move between two routes instead of setting one key.
- Route files: `routes/teams.index.tsx` (the list, replacing today's `teams.tsx`, which has no `Outlet`), `routes/teams.$team.tsx` (layout with `Outlet`), `routes/teams.$team.index.tsx` (Start), one file per page.
- The layout's `beforeLoad` awaits the team list (cached after the first visit; start the page's own requests in parallel, not after it) through `queryClient.ensureQueryData` and checks the HTTP status itself (the generated client resolves 429 and 5xx as values). A 200 list without the slug: not-found page. A failed list: the API-down banner with a retry that invalidates the cached failure and the router, never a false 404. `ensureQueryData` returns a cached 429 as data, so the guard reads `status` and refetches on anything but 200. Tests: 429 then 200, network failure then recovery.
- The last team is saved after the navigation commits (in the layout component), not in `beforeLoad`, which a newer navigation can supersede.
- Per-route `validateSearch` replaces the one root schema with every key; this removes `team: undefined as unknown as string`, the root redirect and most `search as never`. Every reader of the root search moves with it: `usePageWindow`, `usePageMap`, `useYourTeamOff`, `useFilterFields`, `useScouting`, `useVersus`, `Answers`, `shell.tsx`, `page-head.tsx`; they read `$team` with `useParams({ strict: false })` and filters from a shared search type, and must work on `/about` and `/accuracy`, where no team is in the path. Start detection (`pathname === '/'` in `useScouting`) becomes a route match.
- `/` goes to `/teams/<saved>` when a team is saved, else `/teams`. Choosing a team from a page carries that page and `window` (`/teams?from=/operator`), instead of always opening Start.
- Changing team keeps the page and `window`, and drops `player`, `agent`, `ability`, `against`, `map` and `vs` (they belong to the old team). One test per page.
- Two stored teams stay separate: `team` (last scouted) and `my-team` (the coach's own, with the `none` sentinel). Report asks first unless `none` was chosen; Matchup explains `none`.
- Report drafts are keyed `report-draft:val:<team>:<opponent>:<window>` (`lib/report-store.ts:43`). The URL rename must not change the key inputs; a test loads a draft saved under the old key.
- Old links: `/`, every page path with `?team=`, `/maps/utility`, and the older `/summary`, `/sheet`, `/method` map to the new paths with `replace`, keeping their filters, dropping `team` from the query, and turning `opponent` into `vs` (Matchup, Veto, Report) or leaving `against` as is. `/method` without a team must reach Accuracy (today the root guard redirects it to `/teams`). An old page link with no team and no saved team goes to `/teams?from=<page>` with its filters, so the pick lands where the link pointed. `e2e/report-print.spec.ts` is identical to the LoL copy and builds `/report?team=&opponent=`; the old-link redirect keeps it passing.
- Touches: every file in `routes/`, `routeTree.gen.ts`, `shell.tsx` links, `lib/nav.ts`, `useChooseTeam`, `teams.tsx` pick, `error-screens.tsx`, `start-blocks.tsx`, `answers.tsx`, `feature-tile.tsx` and `page-head.tsx`, about 25 `navigate({ to: '.' })`, and every e2e file that builds a URL: `app.ts`, `helpers.ts`, `pages.spec.ts`, `flows.spec.ts`, `baseline.spec.ts` (run apart from the main suite), `start-overview.spec.ts`, `start.spec.ts`, `spec.spec.ts`, `fix-review.spec.ts` (20 URLs), `part-b.spec.ts` (11), `fixes.spec.ts`, `operator.spec.ts`, `backdrop.spec.ts`, `report.spec.ts`, `team-picker.spec.ts`, `report-print.spec.ts` (through the redirect).
- New e2e cases: canonical path, each old link, no team, unknown team, failed team list, back and forward, a saved draft, filters kept on team change.
- Open: should a remembered `my-team` refill `vs` after a team change drops it? Today it refills at once.
- LoL: keep its own routes and redirects (its root defaults to `cloud9-kia`, its Report needs an opponent, its `/summary` is a real page). Same shape later only if wanted.

## Parallel work

The work runs in phases. Inside a phase, lanes run in parallel, one agent per lane, and no two lanes edit the same file. A phase ends when the lead has merged every lane and the merged result passes the gate. The next phase branches from that merge.

### Rules for every lane

- **Own files only.** A lane edits only the files its row lists, plus new files under the paths it lists. A lane that needs a change in someone else's file stops, writes the change in its pull request description under "For <lane>", and goes on without it. The owner picks it up, in this phase or the next.
- **Shared helpers are add-only.** Inside a phase, nobody changes the signature or behaviour of an existing export that another lane's files use (`sumRate`, `windowLabel`, `Select`, `teamsOf`). Add a new export instead, and move callers in a later phase.
- **Contract changes are additive.** New optional fields only, so a regenerated `generated.ts` never breaks a lane that has not rebased.
- **Single-owner files.** Only the lane named here may edit these, in the phase named:

| File | Owner |
| -- | -- |
| `package.json`, `package-lock.json`, `vite.config.ts`, `playwright*.config.ts`, `.github/workflows/ci.yml` | Phase 0 lane P; later the lead only |
| `src/main.tsx`, `src/lib/notices.ts`, `src/lib/reveal.ts`, `src/lib/use-pin.ts`, `src/lib/format.ts`, `src/lib/val-assets.ts` | Phase 0 lane P; in later phases only the lane listed for them |
| `src/routeTree.gen.ts`, every file in `src/routes/` | Phase 2 lane N. In Phases 1 and 3 the route files belong to the lanes listed there; only N adds, renames or deletes a route |
| `contract/openapi.json`, `backend/**` | Lane D, in every phase |
| `frontend/orval.config.ts`, `frontend/src/api/generated.ts` | Lane D until Phase 3; in Phase 4 the lane named for `override.query` |
| `e2e/app.ts`, `e2e/helpers.ts`, `e2e/fixtures.ts`, `e2e/global-setup.ts` | Phase 0 lane T, then Phase 2 lane N |
| `docs/jetbrains.md`, this plan, `CHANGELOG.md` (generated) | The lead only |

- **Generated files.** `npm run dev` and `npm run build` rewrite `routeTree.gen.ts`. A lane that is not N and sees it change runs `git checkout -- src/routeTree.gen.ts` before committing. `generated.ts` comes only from `npm run api` in lane D.
- **Unit tests** sit next to their source (`lib/*.test.ts`) and belong to the source file's owner.

### Workflow

- **Branches.** The lead keeps `refactor/frontend-quality` as the integration branch. Each lane works in its own worktree off the phase's start commit: `git worktree add ../wt-<lane> -b refactor/<phase>-<lane> refactor/frontend-quality`, then `npm ci` in its `frontend/`. Nothing goes to `main` until the last phase passes.
- **Servers.** The API on `:8200` is read-only for frontend lanes and shared. Lane D runs its own API on `:8201` while it changes the backend. Each frontend lane runs its own dev server, `npm run dev -- --port <port> --strictPort`, and runs e2e with `E2E_BASE_URL=http://localhost:<port>`. Ports: T and N 5181, A and S 5182, B, C2 and R 5183, C and M 5184, E and E2 5185, P 5186; the lead's merged branch 5180. Separate ports keep each lane's API call log (`e2e/helpers.ts` `CALLS` is named by port) and its `localStorage` (saved team, drafts) apart. Never run e2e without `E2E_BASE_URL`: every lane would share the `default` call log.
- **Gate per lane pull request.** `tsc -b`, `npm run lint` (warnings no higher than the phase's start commit), `npm test`, `npm run build`, local e2e on the lane's port.
- **Gate per phase.** The lead merges the lanes in the order the phase gives, then runs the same gate on the merged branch, including the full local e2e suite once. Lint warnings are counted on the merged branch. A failure that only shows after merging goes back to the lane whose files it is in.
- **Log and screenshots.** Lanes save screenshots as `docs/img/YYYY-MM-DD-tool-<lane>-topic.png`, so names never collide, and put their `docs/jetbrains.md` rows in the pull request description. The lead copies the rows into `docs/jetbrains.md` after the merge.
- **Commits.** `type(scope): summary`, one test-first commit per bug; JetBrains AI trailers as in `AGENTS.md`.

### Phase 0: gate and groundwork (2 lanes)

| Lane | Work | Files |
| -- | -- | -- |
| [x] T: tests | Fix the stale e2e tests (`flows.spec.ts` and `fix-review.spec.ts` expect a sidebar team dialog, now a link to `/teams`; `team-picker.spec.ts` expects another dialog title). Add a unit test that loads a report draft saved under today's key; it guards Phases 1 and 2 | `e2e/**`, `src/lib/report-store.test.ts` |
| [x] P: platform | P1, P3, P12, P13, P14, P6 (with the reveal observer moved to `lib/reveal.ts`), P2 if the CSS indicator is quick, else Phase 3. New helpers with no callers moved yet: `sideWord` and `BUY` in `lib/format.ts`, `portrait` in `lib/val-assets.ts`, `usePin` in `lib/use-pin.ts`, `staleUnlessOk` in `lib/query.ts`. Measure the entry chunk before and after | `package.json`, `package-lock.json`, `src/main.tsx`, `src/motion.css`, `src/index.css`, `src/lib/{notices,reveal,use-pin,format,val-assets,query}.ts`, `src/components/scout/shell.tsx`, `src/components/scout/team-list.tsx`, `src/components/scout/report.tsx` (only the two strings out), the first line of `src/components/scout/report-editor.tsx` (CSS import), `public/flags/**` |

Lane D (backend, owner bury7) starts here and runs through Phase 2: the Habits privacy rule (Habits publishes "Operator rounds, attack 1/186" while Operator hides it), and a check whether B3's verdict and B9's totals are built on the server (if so, the fix is D's and the frontend part moves to Phase 3). Then `override.query` in `orval.config.ts` so callers need no `as never`. One contract pull request at the end of each phase, merged last in that phase.

Merge order: T, then P, then D.

Status, 2026-12-13: T and P merged into `refactor/frontend-quality`. T fixed eight stale e2e specs (`fix-review`, `fixes`, `flows`, `team-picker` and four in `start`) and added the draft key test. P did P1, P2, P3, P6, P12, P13 (helper and default) and P14, and added the helpers. Entry chunk 734.34 kB (238.95 kB gzip) to 504.89 kB (163.75 kB gzip); entry CSS 70.04 kB to 55.50 kB. Lane D did not run in Phase 0, by the owner's choice; its work stays queued.

### Phase 1: bugs outside the navigation hooks (4 lanes + D)

No lane in this phase touches `page-filters.tsx`, `use-teams.ts`, `team-picker.tsx`, `components/scout/report.tsx`, `__root.tsx`, `teams.tsx`, `shell.tsx` or `lib/nav.ts`: Phase 2 rewrites them, so their bugs wait for Phase 3. A lane's e2e tests go in new files of its own, `e2e/<lane>-*.spec.ts`, built on the existing helpers, which no lane edits in this phase. Every lane moves its own files to the Phase 0 helpers (`sideWord`, `portrait`, `BUY`, `usePin`, `staleUnlessOk`), including the inline side ternaries in its files.

| Lane | Work | Files |
| -- | -- | -- |
| [x] A: map pages | B1, B2, B3 (frontend part), B8 (Spots and Utility show an empty state when there is no map), B16, B21, P10, `usePin` on Spots and Utility, delete `frameUV` | `routes/{spots,maps.utility,operator,overview,players}.tsx`, `components/scout/{map-view,heat-layer,map-zoom}.tsx`, `lib/utility-marks.ts` (+ test) |
| [x] B: Start | B7, B9 (Start parts; `sumRate` gets a new export, the old one stays), B14, B8 (Start tiles stop waiting when there is no map), the strongest-side helper, the Start league cards (first map ban card, 47/97 against the league's 10/97; the repeated utility spot card; the matching rows in `HeldStrip`) | `routes/index.tsx`, `components/scout/{answers,start-blocks,dash,counter-lines,feature-tile}.tsx` |
| [x] C: report, matchup, veto | B5, B6, B12, B13, report keyboard drag and the outline order after a mouse drag (check by hand); `portrait` in the report | `routes/{report,matchup,veto,sheet,summary}.tsx`, `components/scout/report-editor.tsx`, `lib/report-store.ts`, `src/report-editor.css` |
| [x] E: widgets and canvas | B11 (team list and filter inputs), B15, B18, B19, P4, `accuracy.tsx` side words, delete `OpponentSelect` and `minimap.tsx` (nothing imports `Minimap` or `CellDots`) | `components/scout/{intro,window-fields,error-screens,team-list,filter-panel,pickers,minimap}.tsx`, `components/scout/backdrop/**`, `routes/accuracy.tsx` |

`report-editor.tsx` and `filter-panel.tsx` are split later (Phase 2 side lanes), so the bug fixes land first and the split moves fixed code.

Merge order: A, B, C, E in any order, then D.

Status, 2026-12-14: Phase 1 merged and gated; waiting for the owner's go before Phase 2. Merged gate on `de4ca52` (dev server on 5180, full e2e once): `tsc -b` clean, lint 72 warnings (Phase 0 76), 85 tests in 23 files (69 in 18), entry chunk 505.52 kB, 163.95 kB gzip (504.89 kB), report chunk 99.90 kB, CSS 55.74 kB, e2e 247 passed, 0 failed, 4 skipped (196/0/4). Still open from Phase 1: B2 (rest needs D), B9 (report part, lane R), B11 (team picker, lane S), side words in `routes/habits.tsx` (three inline copies; no Phase 1 lane owned the file).

- A merged in #43 (`c0a7744`): B1, B2 (frontend part only), B3, B8 (Spots and Utility), B16, B21, P10, helper moves, `frameUV` deleted. B2 stays open: the rest needs lane D (`AbilityRow` needs a `players` array; the `/maps/utility` layer needs a caster per cell or a `player` filter; `AbilityRow` has no per-side data).
- B merged in #47 (`c1078e8`): B7, B8 (Start), B9 (Start parts; the report part is lane R in Phase 3), B14, the strongest-side helper, the league cards and held rows. A card with no measured margin (the Operator card, which has no evaluation row) sorts last, so it is cut first when four findings held up.
- C merged in #49 (`1bb1225`): B5, B6, B12, B13, the outline order after a mouse drag, a keyboard drag regression test (no bug found), `portrait` and `sideWord`. Gate: lint 75, 72 tests in 19 files, entry 504.98 kB, report chunk 99.90 kB, e2e 238/0/4.
- E merged in #50 (`de4ca52`): B11 (team list and filter search), B15, B18, B19, P4 (the backdrop stops 2.6 s after the last mouse move with a cooled still frame, pauses when hidden, caps the canvas at about 2.5 million pixels, fixes the first stamp count), `accuracy.tsx` side words, `minimap.tsx` and `OpponentSelect` deleted. With `minimap.tsx` gone, every outline caller uses `staleUnlessOk`, so P13 is done.
- Phase 1 worktrees and temp branches are removed. The lead worktree `../wt-lead` on `refactor/frontend-quality` stays for the next phase (the main checkout may be on another branch).

How Phase 1 runs (owner decisions, 2026-12-13 and 14):

- One lane agent at a time, in the order A, B, C, E. Each lane is reviewed, gets its pull request and is merged before the next starts. Lanes after A rebase onto `refactor/frontend-quality` (plain `git rebase`) before their final gate.
- The lead never edits source or tests; findings go back to the lane. Review: diff against the lane's file list, test fails on each commit's parent, no new comments, no trailers, rules.md copy; `/code-review medium`, the `design-reviewer` agent, `copy-editor` (read-only) for user-facing text; then the lead reruns the gate and the full e2e on the lane's port.
- Pull requests use the repo template with the gate and local e2e result and no attribution line. The repo refuses merge commits: merge with `gh pr merge --squash`. Lanes never push. Never touch `main`.
- House rules for every lane prompt: no code comments of any kind; no Co-Authored-By, Assisted-by or "Generated with" lines (this overrides the JetBrains trailer rule above); rules.md copy and styling; phones first at 375 px; x/n on every number; one test-first commit per bug; `git checkout -- src/routeTree.gen.ts` before committing.
- Approved spec edits outside lane files: B may change `e2e/spec.spec.ts:26`, `:39`, `:40` and `e2e/start-overview.spec.ts:20-30`; A changed `e2e/spec.spec.ts:34` and `:42` (legend text).
- Servers: API `VAL_SCOUT_RATE_LIMIT=1000000 .venv/Scripts/val-scout.exe serve` from the repo root (raised limit allowed for dev); dev server `npm run dev -- --port <port> --strictPort --bypass-lock`; e2e only with `E2E_BASE_URL`. Stop servers by PID; never touch the owner's 5173.
- Lane D does not run; its work stays queued (ask each phase). B4 is not intended (lane S fixes it). A remembered my-team refills `?vs` after a team change.

Notes for later lanes: For N, Start tiles can reuse `useTileMap`, and `lib/use-no-map.ts` holds the map pages' no-map wording. For R, `publishedTotals` in `components/scout/totals.ts` and `noMapWhy` in `components/scout/no-map.ts`. For S, `team-picker.tsx` search needs `focus-within:outline-offset-2` (B11). For E2 or Phase 4, `Seg` in `dash.tsx` has no 44 px tap target. Screenshots due: A (B1 debugger on `roleShare`, B16 keyboard focus, B21, B3, B8, B2, P10), C (B12 veto copy before and after), E (B11 focus ring before and after).

Open questions for the Phase 1 checkpoint:

1. `staleUnlessOk` treats every non-200 (also 404 `no_games_in_window` and `below_privacy_floor`) as a failure, so those refetch on every mount. Only 429 and 5xx?
1. The nav indicator fades in on the new tab instead of gliding (Phase 0 P2). Keep?
1. Rule breaks nobody owns: intro gradient and glow (`motion.css` about lines 20 to 23), `.late-in` pulse loops under reduced motion.
1. The repo copies of `.claude/agents/*.md` and `rules.md` have broken frontmatter (mdformat turned `---` into `____`).
1. Rank the Start Operator card some other way?
1. Qodana (`pr-mode: false`) reports old backend notices as new on frontend pull requests; switch `code_quality.yml` to `pr-mode: true`?

### Phase 2: default window and team in the path (lane N + side lanes)

Lane N owns every file in "Touches" above, the default-window and default-map files (`components/scout/{page-filters,use-teams,pickers,report,team-picker}.tsx`) and all of `e2e/**`, including the Phase 1 lane specs. It works in three pull requests, in order:

1. Default window from `scope.window`; Start tiles on `usePageMap`. Map pages must still load with no window in the URL (today they wait for one), and opponent-aware defaults (Operator, Utility with `against`) keep their own rule. Tests: same URL, same window on every page except Start and Veto; Start tiles on a team whose busiest map differs between `all` and meta; the Phase 0 draft test still passes (the draft key holds the resolved window).
1. Team in the path with the old-link redirects, every e2e URL assertion changed in the same commit, and the new navigation tests.
1. `opponent` to `vs` on Matchup, Veto and Report, with its own redirect and tests.

Side lanes, on files N does not touch:

| Lane | Work | Files |
| -- | -- | -- |
| [x] C2: report split | Split `report-editor.tsx` as listed under Overloaded files; `report-editor.tsx` keeps its exports | `components/scout/report-editor.tsx`, new `components/scout/report/**` |
| [x] E2: filter panel | One `Segmented` for `Control` and `FieldBody`; `Select` to `select.tsx`, still exported from `filter-panel.tsx` | `components/scout/filter-panel.tsx`, new `components/scout/select.tsx` |
| [ ] D | Its contract pull request for this phase | as above |

Merge order: C2, E2, then N's three pull requests, then D.

Status, 2026-12-14 (boxes are ticked when a lane is merged):

- C2: merged in [#51](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/51) (`e102eb5`, squash, no trailer): `3d755d0` split, `a62f946` puts back the 21 existing comments the split had dropped. Gate on `a62f946`: `tsc -b` clean, lint 72, 85 tests in 23 files, build OK (entry 505.52 kB, report chunk 99.95 kB), full local e2e on 5183 247 passed, 0 failed, 4 skipped; CI green. `report-editor.tsx` keeps every export; the drag (mouse, keyboard, touch) and draft cases ran.
- E2: merged in [#52](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/52) (`a107ce6`, squash, no trailer): `c3a6832`. Gate: `tsc -b` clean, lint 72, 85 tests in 23 files, build OK (entry 505.54 kB), full local e2e on 5185 247 passed, 0 failed, 4 skipped; CI green. `Select` is still exported from `filter-panel.tsx`; `Control` and `FieldBody` render one `Segmented`.
- Gate after C2 and E2 on `1eae9ef` (dev server 5180): `tsc -b` clean, lint 72, 85 tests in 23 files, build OK (entry 505.54 kB, report chunk 99.95 kB, CSS 55.74 kB), full local e2e 247 passed, 0 failed, 4 skipped.
- N1: merged in [#53](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/53) (`5d07a58`). Branch `refactor/phase2-N1` in `../wt-N` (port 5181): `a1946f3` (pages default to the API's window, Start tiles on `usePageMap`), `7c8c575` (the report waits for the team window before it opens a draft; draft keys unchanged), `a8d4eb3` (test), `e36b656` (the older B1 test now checks the answer's window instead of a `window` param). Gate on `a8d4eb3`: `tsc -b` clean, lint 72, 85 tests in 23 files, build OK (entry 505.51 kB); `e2e/n-window.spec.ts` 4 passed, and its draft test fails on `a1946f3`; full local e2e on 5181 249 passed, 2 failed (the B1 `window sent` assertions), 4 skipped; on `e36b656`, `fix-review.spec.ts` and `n-window.spec.ts` 25 passed, 0 failed. Also edits `lib/use-no-map.ts` (outside N's list), so Spots and Utility still show their no-map notice without a window.
- N2: merged in [#54](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/54) (`700662a`). Full local e2e on `49b6701` (5181): 287 passed, 0 failed, 4 skipped. `refactor/phase2-N2` in `../wt-N` (port 5181), off `49621a7`: `30dabd1` (team in the path, old-link redirects, every e2e URL, `e2e/n-nav.spec.ts`), `353137e` (Start links keep map and opponent; a 404 under a team path keeps the tool links), `49b6701` (the team list failure panel is the page's `h1`, no shadow, shares the banner's words). Gate on `49b6701`: `tsc -b` clean, lint 72, 88 tests in 24 files, build OK (entry 510.26 kB, was 505.54 kB). Reviewed by the lead, `design-reviewer` and `copy-editor`.
- N3: merged in [#56](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/56) (`19349ef`). `refactor/phase2-N3` off `700662a`: `3e41de0` (`?vs` on Start, Matchup, Veto and Report, `opponent=` links redirect, `e2e/n-vs.spec.ts`), `fc5101a` (three of the four `test.fixme` placeholders resolved; Composition filter stays, no page has it). Gate on `fc5101a`: `tsc -b` clean, lint 72, 89 tests in 24 files, build OK (entry 510.29 kB). Full local e2e on `fc5101a` (5181, run by the lane): 303 passed, 0 failed, 1 skipped.
- Phase 2 gate on `19349ef`: `tsc -b` clean, lint 72, 89 tests in 24 files, build OK (entry 510.29 kB, report chunk 100.07 kB); full local e2e (5180, API 8200 at `EXPORT_VERSION` 34): 303 passed, 0 failed, 1 skipped (Composition filter placeholder). Phase 2 is done except lane D, which stays queued with bury7. The "Default window" and "Default map" duplicates are ticked: N1 resolved both (Answers keeps the busiest Operator map on purpose).
- Sync with `main`: merged in [#57](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/57) (`2d44e41`). `refactor/sync-main` in `../wt-sync`: `2b1a6a3` (merge, conflicts in `docs/jetbrains.md` and `pyproject.toml` kept both sides), `8473fa9` (regenerated client, `not_recorded` on Veto), `51543fa` (the copy does not promise All; e2e check on `made-in-brazil`). App database re-exported at `EXPORT_VERSION` 35 (267 s, leak scan clean). Full local e2e on `51543fa` (5186, API 8202 from the branch): 304 passed, 0 failed, 1 skipped.
- Paused 2026-12-14 after #57 (lifted, see below). Next: wait for bury7's `feat/winning-features` on `main`, then a second sync, then Phase 3. Before any e2e on this branch, serve an API at `EXPORT_VERSION` 35 from `../wt-lead` with `VAL_SCOUT_RATE_LIMIT=1000000` (`uv sync --all-extras` first; `backend/data/app.duckdb` there is the 35 export from #57, re-export after any backend change); the API on 8200 (main checkout) is at 34 and fails the veto check. The lane worktrees and branches are deleted; only `../wt-lead` remains.
- Owner decision 2026-12-14: after N3 and the Phase 2 gate, one sync pull request merges `main` (#44, #45) into `refactor/frontend-quality`: regenerated client, `not_recorded` on Veto, app database re-exported at `EXPORT_VERSION` 35, full e2e. Phase 3 waits until bury7's `feat/winning-features` lands on `main`, then a second sync. Lane D stays with bury7.
- Owner decision 2026-12-14 (later): Phase 3 starts now without waiting for bury7's `feat/winning-features`; the second sync with `main` comes after it merges.
- D: queued (owner's choice).

Notes from this phase:

- Both side lanes' commits carry a `Co-authored-by: Junie` trailer; the squash messages of #51 and #52 leave it out.
- The plans moved to `docs/plans/` with an index (`dd04a45`, 2026-12-14).
- Run the full e2e suite only before a pull request or after a big change (owner, 2026-12-14), and one suite at a time: three at once made Windows fail to start processes (`0xC0000142`) and timed tests out.
- For M (P8): since N2 the `$team` layout awaits the team list, so on a first visit the page's own requests start after it; the loader prefetch removes that wait. N2 also moved `as never` from 29 to 31 casts.
- For S: `lib/page-search.ts` (N2) holds the shared search type; build `lib/page-scope.ts` on it.
- Found in the N2 review, older than N2, no owner yet (Phase 3 S or Phase 4): the shared `button` and `primary` classes in `error-screens.tsx` give about 30 px tap targets (rules: 44 px), as do the "more" and "How we test them" links in `start-blocks.tsx`; the API-down copy speaks to developers ("check that the API is running on localhost"), and `team_not_found` says "from the sidebar", which phones do not show.
- The 4 skipped tests are `test.fixme` placeholders in `e2e/spec.spec.ts:195-198`. Two look stale (the weapon switch exists and is tested in `operator.spec.ts`; counter suggestions landed in #33): for N, turn them into checks or delete them.

### Phase 3: navigation hooks and follow-ups (lanes S, R, M, X)

| Lane | Work | Files |
| -- | -- | -- |
| [x] S: scope | Hooks out of `page-filters.tsx` into `lib/page-scope.ts`; B4 (if confirmed), B10, B17 with B20 (one placeholder rule), P7, B11 (team picker), the `team-picker.tsx` split and its `eslint-disable` | `components/scout/{page-filters,team-picker,use-teams,page-head}.tsx`, new `lib/page-scope.ts`, new `components/scout/{team-grid,need-opponent}.tsx`, `lib/my-team.ts`, `lib/query.ts` (+ test) |
| [x] R: report and matchup | B9 (report part), `as never` on its routes, and the "Code quality" rows owned by R: `Brief` to `Report`, Matchup imports from `lib/my-team.ts` and the split files, `export` dropped from `report*` internals | `routes/teams.$team.{report,matchup,veto}.tsx`, `components/scout/report.tsx`, `components/scout/report/**` |
| [x] M: pages | P8 (prefetch in the `$team` layout), `as never` on the other routes and components, the `start-blocks.tsx` and `intro.tsx` `eslint-disable`s, P2 if Phase 0 left it, and the "Code quality" rows owned by M: Start tiles to `start-tiles.tsx` and cards to `lib/start-cards.ts`, the `error-screens.tsx` split with its LoL leftovers deleted, `useUtilityView`, `against` naming on Utility and Operator, side words in Habits, `intro.tsx` storage, `Showcase` deleted, `Method` to `Accuracy` | `routes/teams.$team.tsx` and every other `routes/teams.$team.*.tsx` not in R, `routes/accuracy.tsx`, `components/scout/{answers,start-blocks,feature-tile,error-screens,intro,shell}.tsx`, new `components/scout/{start-tiles,error-notice,not-found,api-down}.tsx`, new `components/scout/error-copy.ts`, new `lib/{start-cards,utility-view,intro-seen}.ts`, `package.json` (only if P2 drops `motion`) |

Merge order: S, R, M, then D.

Status, 2026-12-14:

- S: started in `../wt-S` on `refactor/phase3-S` off `f25ee56`, dev server 5182, API at `EXPORT_VERSION` 35 on 8202 from `../wt-lead` (an untracked `frontend/vite.local.config.ts` points the proxy there; it is in `.git/info/exclude`). Baseline: `tsc -b` clean, lint 72. Lane report: 8 commits `a277238`..`b18d1c1` (B11, page-scope move, B4, my-team move, B10, B17 with B20, P7, team-picker split without `eslint-disable`); lint 72, 99 tests in 26 files, entry 510.70 kB; `/filters` on one page load 3 answered to 2 (no params, then the meta window). Lead check: each fix's unit test fails on its parent; full local e2e on `b18d1c1` (5182) 308 passed, 0 failed, 1 skipped. Back to the lane from `/code-review`: on a non-200 `/filters` the team prompt never shows (show it, fill nothing in), and `s-b11.spec.ts` rewrites the tracked screenshot on every run. Fixed in `57379b9` (the prompt shows on any answer; the remembered team fills in only after a 200) and `ba8c709` (screenshot only with `S_SHOT`); gate on `ba8c709`: lint 72, 101 tests in 27 files, entry 512.11 kB; `start`, `team-picker`, `s-*`, `n-vs`, `c-report`, `c-matchup` specs 58 passed. Merged in [#58](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/58) (`10df737`, squash, no trailer), CI green. `../wt-S` and its branch removed.
- R: started in `../wt-R` on `refactor/phase3-R` off `ddff2fc`, dev server 5183, API 8202. Baseline: `tsc -b` clean, lint 72. Merged in [#59](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/59) (`c7d023f`): `0ad3542` B9 (the report cover's "Rounds analysed" from `publishedTotals`, "(published only)" and the maps left out; `e2e/r-report.spec.ts` fails on the parent), `1f6340b` (`as never` 4 to 0 in its routes, `Brief` to `Report`, imports from the split files, four internals unexported). Gate: lint 71, 101 tests in 27 files, entry 512.14 kB, report chunk 100.27 kB; full local e2e (5183) 309 passed, 0 failed, 1 skipped; CI green. Seen, not fixed: Matchup and Veto show some numbers without x/n; a stale JSDoc about `kicker` in `report.tsx`.
- Owner decision 2026-12-14: run lanes in parallel where their files do not overlap. M started in `../wt-M` (5184) and X in `../wt-X` (5186), both off `206af3a`, beside R. X is the part of Phase 4 that can run now: dead code in files R and M do not own, and the new DRY helpers added without moving callers (`live`, `capitalise`, `errorOf`, `teamFromPath`, asset helpers), with a caller list for Phase 4. Each lane runs only its own specs; the lead runs one full e2e suite at a time, per pull request. Merge order: R, M, X (any order if no conflict), each rebased on the last merge before its final gate.
- X: six commits (dead code: `pixel-field.tsx`, `RateBar`, `Card`, `PORTRAITS`, `confident`, eight needless exports; helpers `live`, `capitalise`, `errorOf`, `teamFromPath`, `abilityIcon`, `roleIcon`, `mapImage`, `weaponImage`, each with tests, no callers moved). Lane gate: lint 70, 108 tests in 29 files, entry 512.11 kB. Rebased on `c7d023f`: lint 69, full local e2e (5186) 309 passed, 0 failed, 1 skipped. Merged in [#60](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/60), CI green. Callers for Phase 4 to move: `live`: `dash.tsx:153,155,202`, `report-editor.tsx:80` (needs a null guard), `teams.$team.index.tsx:195`, `teams.$team.matchup.tsx:134`, `teams.$team.operator.tsx:88`, `teams.$team.report.tsx:102,103`, `teams.$team.veto.tsx:64`; `capitalise`: `error-screens.tsx:60` (`cap`), `report/panel.tsx:30`, `lib/layer.ts:17`, and `title`/`mapTitle` can become it; `errorOf`: `answers.tsx:34`, `page-head.tsx:92`, `lib/use-no-map.ts:5`, `teams.$team.matchup.tsx:37` (keeps its 422 check); `teamFromPath`: `lib/query.ts:5`, `error-screens.tsx:122`; `abilityIcon`: `dash.tsx:122`; `roleIcon`: `dash.tsx:132,136`; `mapImage`: `map-image.tsx:9`, `map-view.tsx:235`, `teams.$team.index.tsx:43`; `weaponImage`: `dash.tsx:143`, `teams.$team.report.tsx:86,226`; an `agentImage` for `agent-icon.tsx:13`. Lines as at `206af3a`; M moves some of them.
- M: ten commits (dead code and LoL error codes, `error-screens.tsx` split, Start tiles and `lib/start-cards.ts`, `useUtilityView`, `against`/`againstName`, `Accuracy`, Habits side words, `lib/intro-seen.ts` and both `eslint-disable`s gone, `as never` 28 to 16 in its files, P8 prefetch: the map answer about 1.2 s sooner on a cold `/spots`). Lane gate: lint 62, 115 tests in 29 files, entry 512.13 kB, 135 specs passed. Code review: no behaviour change. Back to the lane: one shared `topMap` for the loader and `usePageMap`, the prefetch reads the value it fetched, `m-p8` covers Utility and the outline, 44 px tap targets in `error-copy.ts` and `start-blocks.tsx`, coach-facing API-down and `team_not_found` copy (the N2 review notes). Fixed in three commits (`topMap`, `topOverviewMap` in `lib/page-scope.ts`; `m-p8` on both pages; `m-tap.spec.ts`). Rebased on #59: lint 61, 119 tests in 29 files, entry 512.35 kB, full local e2e (5184) 314 passed, 0 failed, 1 skipped. Pull request [#61](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/61); rebased again on #60: lint 59, 126 tests, build OK.
- M merged in [#61](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/61) (`bdd018a`), CI green.
- Phase 3 gate on `bdd018a` (dev server 5180, API 8202 at `EXPORT_VERSION` 35): `tsc -b` clean, lint 59 (Phase 2 72), 126 tests in 31 files, build OK (entry 512.35 kB, report chunk 100.26 kB, CSS 55.01 kB), full local e2e 314 passed, 0 failed, 1 skipped. Phase 3 is done; lane D stays with bury7.
- Junie Lite (read-only) reviewed S and R, X and M: B22 and B23 are new (older than the lanes); the rest checked and left as is (log in `docs/jetbrains.md`).

### Phase 4: cross-cutting cleanup (three waves)

Split by files, not by principle: renames and re-export removal touch every importer, so two lanes split by principle would edit the same import lines. Each lane does every open "Code quality" row and bug in its own files; old names stay as aliases or re-exports until Wave 2. Lane prompts re-grep by pattern (`hidden &&.*n > 0`, `/val/`, `as { code`, `/teams/`), not by the line numbers above, which predate #61. Lint ceiling: 59, the Phase 3 gate's count. Every pull request gets a Junie Lite read-only review and a short `docs/jetbrains.md` row; the lead runs one full e2e suite at a time.

Wave 0, one small pull request: every new name the moves need, the old names kept. `lib/weapons.ts` (`pickers.tsx` re-exports it), `makeRate` in `lib/rate.ts` (`rates.ts` re-exports it), `windowLabel` with its second parameter optional, `useTeamAsker` in `use-teams.ts` (`useTeamDialog` an alias), `agentImage` in `lib/val-assets.ts`, `agentKey` and `splitCsv` beside `norm` and `csv`, `lib/label-layout.ts` (`map-labels.ts` re-exports it), `TeamOption` in `lib/team-option.ts` if the import cycle is still there, `sideTone(side)`, one percent text helper. After Wave 0 no lane edits a shared `lib/` helper.

Wave 1, four lanes in parallel, one owner per file:

| Lane | Files | Rows |
| -- | -- | -- |
| [x] 4P: primitives and map | `dash.tsx` (split to `layout.tsx`, `icons.tsx`, `bars.tsx`, re-exported), `viz.tsx`, `rate.tsx`, `section.tsx`, `hint.tsx`, `horizon.tsx`, `counter-lines.tsx`, `map-view.tsx` (+ new hook file), `map-image.tsx`, `map-zoom.tsx`, `heat-layer.tsx`, `agent-icon.tsx`, `player-flag.tsx`, `team-badge.tsx`, `team-tag.tsx`, `theme-toggle.tsx`, `intro.tsx`, `backdrop/**`, `lib/{theme,layer}.ts` | B24; `dash.tsx` split; `map-view.tsx` god object; DRY live, asset URLs, percent, side colour, theme, random helper; `Note` and `Kpi` `against` names; dead types |
| [x] 4S: scope and shell | `page-head.tsx` (split), `page-filters.tsx`, `filter-panel.tsx`, `select.tsx`, `window-fields.tsx`, `use-teams.ts`, `team-picker.tsx`, `team-grid.tsx`, `team-list.tsx`, `need-opponent.tsx`, `team-layout.tsx`, `shell.tsx`, `feature-tile.tsx`, `about.tsx`, `error-*.ts(x)`, `not-found.tsx`, `api-down.tsx`, `no-map.ts`, `lib/{query,use-no-map,page-scope,page-search,nav,my-team,team-dialog}.ts`, `routes/{__root,$,index,about,teams.index}.tsx`, `frontend/orval.config.ts` and `src/api/generated.ts` (`override.query`) | `page-head.tsx` split; `useFilterFields` builders and `:213`; `usePageMap` ranking; `games` prop; DRY team name, error body, team from a path; coupling: import cycle, `useTeamDialog`, endpoint casts; `Link` casts in its files |
| [x] 4G: pages and Start | `routes/teams.$team.{tsx,index,counters,habits,operator,overview,players,spots,utility}.tsx`, `routes/accuracy.tsx`, `start-tiles.tsx`, `start-blocks.tsx`, `answers.tsx`, `pickers.tsx`, `lib/{start-cards,utility-view,habits,role-share,utility-marks}.ts` | DRY live, asset URLs, percent, team name, error body in its files; Players and Habits router coupling; `against` in `useWeaponRounds`; `Link` casts in its files |
| [x] 4R: report, Matchup, Veto | `routes/teams.$team.{report,matchup,veto}.tsx`, `report.tsx`, `report-editor.tsx`, `report/**`, `totals.ts`, `lib/report-store.ts` | B22 (check what Start and Overview show when every row is hidden), B23, B25; `report/panel.tsx` templates; Matchup router coupling; DRY live, capitalise, asset URLs, error body in its files |

Wave 2, one lane after Wave 1: delete the old names and re-exports (`pickers.tsx`, `rates.ts`, `map-labels.ts`, `title`/`norm`/`csv`, `windowLabel`'s second parameter, and the `page-filters`, `team-picker`, `error-screens` and `dash` re-exports), each gated on a grep that finds no importer; then the performance items measured before and after (request counts from the network panel, a performance trace for P4, P6 and P10).

Status, 2026-12-14:

- Wave 0 merged in [#62](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/62) (`188eb7b`): `lib/weapons.ts` (`pickers.ts` re-exports it), `makeRate`, `useTeamAsker`, `agentImage`, `agentKey`, `splitCsv`, `lib/label-layout.ts`, `sideTone`, `percentText` (a percent fragment; x/n stays beside it); `windowLabel`'s second parameter was already optional; no import cycle, so `TeamOption` stays. Gate: lint 59, 138 tests, full local e2e (5186) 314 passed, 0 failed, 1 skipped. Junie Lite: one note (`percentText` carries no x/n), kept as a fragment. The lead merged it before CI finished by mistake; CI then passed.
- Wave 1 started: 4P (`../wt-4P`, 5182), 4S (`../wt-4S`, 5183), 4G (`../wt-4G`, 5184), 4R (`../wt-4R`, 5185), all off `188eb7b`. Shared lane rules: `../lane-rules.md` (outside the repo).
- 4R merged in [#63](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/63) (`3e65372`): B22 (`roundsFact`), B23 and B25 (`matchup-text.ts`), report templates in `report/use-templates.ts`, Matchup page owns the router. Gate: lint 59, 142 tests, entry 512.42 kB; full e2e 314 passed, 1 skipped. Junie Lite: no findings.
- 4S merged in [#64](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/64) (`d219767`): `page-head` split (`heading.tsx`, `heading-state.ts`, `team-kpis.tsx`), one builder per filter field, pure `rankPageMaps`, `games` prop gone, `as never` 11 to 0 in its files; no orval `override.query` needed (the generated hooks take `{ query: { enabled } }`). Gate: lint 59, 144 tests, entry 512.83 kB; full e2e 314 passed, 1 skipped. Junie Lite: no findings.
- 4P merged in [#65](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/65) (`233c5b0`): B24 (`map-legend.ts`, never a bare count), `dash` split into `layout`, `icons`, `bars`, `sum-rate`, `use-top`; `use-map-view.ts`; `useTheme` owns the theme; `lib/random.ts`; `Kpi` `baseline` (`against` an alias until Wave 2). Gate: lint 59, 149 tests, entry 512.85 kB; full e2e 311 passed, 3 failed (two legend assertions updated to x/n, one report drag test passed 6 of 6 alone). Junie Lite: one finding (a bare count when the shared top is filtered out), fixed.
- 4G merged in [#66](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/66) (`fffdd3c`): B26 (Overview totals from `publishedTotals`, each tile its own label and note; `Body` in `overview-body.tsx` so the route still code-splits), a thin `Kpi` shows its note after "Few games: no verdict.", Players and Habits take props instead of reading the router, `as never` 4 to 0. Gate: lint 58, 152 tests, entry 512.77 kB; full e2e 314 passed, 1 skipped. Junie Lite: three findings, one fixed (the Rounds tile used the map counts' note), two already carry x/n on the next line.
- Wave 2 merged in [#67](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/67) (`8137f54`): `pickers.ts`, `rates.ts`, `map-labels.ts`, `error-screens.tsx` and `dash.tsx` deleted after every importer moved; `title` to `capitalise`, `norm` to `agentKey`, `csv` gone; the `useTeamDialog`, `Kpi` `against`, `useWeaponRounds` `opponent` aliases and `windowLabel`'s second parameter removed. Junie Lite: one finding (the n = 8 thin boundary lost its assertion), restored.
- Performance, before (`bf0a0ed`) and after (`8137f54`), Chrome at 1440 px: `/api/` requests per page load unchanged (Start 31, Overview 10, Spots 12, Utility 14, Operator 16); P4 idle 5 s main-thread task time 34.7 and 36.5 ms, no style or layout work; P10 hover over 20 Utility rows 994 and 969 ms, about 225 style recalcs and 1,700 paint events (hover still repaints; a later perf item if it matters); P6 hover over Habits rows 175 ms both.
- Phase 4 gate on `8137f54`: `tsc -b` clean, lint 48 warnings (Phase 3 gate 59), 147 tests, entry chunk 505.48 kB (Phase 3: 512 kB), `as never` 0 outside tests; full local e2e on the same tree 314 passed, 0 failed, 1 skipped. Phase 4 done. Next: copy the shared logic to the LoL app; second sync with `main` after `feat/winning-features` merges.
- After Phase 4, 2026-12-15: the comments still in `frontend/` (171 in 61 files: `src`, `e2e`, CSS, configs) removed on request in [#68](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/68) (`c50d951`); only the `vitest/config` type reference in `vite.config.ts` stays. Gate: lint 48, 147 tests, entry 505.48 kB; full local e2e (5190, API at `EXPORT_VERSION` 35) 314 passed, 0 failed, 1 skipped.
- Folder layout, 2026-12-15, merged in [#69](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/69) (`ab29a57`): `components/scout/` (74 files) split by area into `components/{shared,app,errors,page-head,filters,map,teams,start,overview,report,about}`; hooks to `src/hooks/` (`use-teams`, `use-top`, and `page-scope`, `utility-view`, `use-no-map`, `use-pin`, `use-media` from `lib`), so `lib` no longer imports from `components`; `TeamOption` to `lib/team-option.ts`, `sum-rate` merged into `lib/totals.ts`, CSS to `src/styles/`; dead `Panel`, `Grid2` and a re-export dropped; `frontend/AGENTS.md` names the folders and the import direction. Built assets kept the same hashes after the move. Gate: lint 47, 147 tests; full local e2e (5191) 314 passed, 0 failed, 1 skipped. Junie Lite: no findings.
- Formatter, 2026-12-15, merged in [#70](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/70) (`81c4e5a`): `oxfmt` 0.83.0 (pinned) formats `frontend/` TypeScript, JSON and HTML; CSS and Markdown left out. `format:check` runs in the prek commit hook and in CI's `frontend-test` job (skipped in `checks`, which installs no frontend). `.gitattributes` checks out `frontend/` text files with LF. Lint size limits as warnings, off in tests: 400 lines a file, 150 lines or 30 statements a function, complexity 20, depth 4, 4 parameters. Layout only: every TS and JSON file parses to the same tree. Gate: lint 99 warnings (47 + 52 size limits), 147 tests, entry 505.48 kB; full local e2e (5192) 314 passed, 0 failed, 1 skipped. The reformat commit is in `.git-blame-ignore-revs`.
- `lib` layout, 2026-12-15, merged in [#71](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/71) (`60c1a31`): `src/lib/` (33 files, 23 tests) split by topic into `lib/{query,nav,stats,game,map,teams,text,app,report}`, tests next to their files, `utils.ts` kept at the root for shadcn, `player-countries.json` from `src/data/` to `lib/game/`. `useStart`, `useMapOrDefault`, `useWeaponRounds` and `useKonami` moved to `src/hooks/`. `no-restricted-imports` now fails lint when `lib` imports hooks, components or `use*` names from the API, React Query or the router, and when `hooks` import components. Gate: lint 99 warnings, 0 errors, 147 tests, entry 505.48 kB; full local e2e (5193) 314 passed, 0 failed, 1 skipped.
- Asset folders, 2026-12-15, merged in [#73](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/73) (`5865760`): the flat images in `public/val/` moved to `val/map/` (map, list and splash images), `val/agent/` (agent images and role icons) and `val/weapon/`; `ability/` and `portrait/` unchanged. Paths follow in `val-assets.ts`, `page-head.tsx`, `SOURCE.md` and two plan docs; all 191 built image paths exist on disk. Gate: lint 99 warnings, 0 errors, 147 tests; full local e2e (5194) 313 passed, 0 failed, 1 skipped (314 tests since #72 removed `team-picker.spec.ts`).
- Second sync with `main`, 2026-12-15, [#78](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/78) (`af9d139`), a real merge commit fast-forwarded onto the branch, since the repository squashes pull requests and #57's squash had hidden #44 and #45 from git (61 conflicts). New from `main`: #55 (privacy-only data rules dropped). The 57 conflicted files the branch had not touched since #45 take `main`'s version, the 11 files #55 deleted go, `AGENTS.md` and `README.md` keep the branch's edits with #55's on top, and the API client is regenerated. Backend now equals `main`'s apart from the two fetch scripts. Gate: prek, pytest 516, tsc, lint 0 errors, 148 tests, build; e2e not run (needs a #55 export). Team logos (#74, #77) and region flags (#76) landed meanwhile as features, outside this plan.

After Phase 4: the shared logic is copied into the LoL app (owner decision, see "LoL drift").

## Screenshots per step

Each lane keeps a short visual record of how it was done: the diff, the debugging, and the choice made. Files go in `docs/img/` as `YYYY-MM-DD-tool-<lane>-topic.png`; the lead adds a row to the `docs/jetbrains.md` Log for each, and the lane links them in its pull request.

| Phase and lane | Tool | Capture |
| -- | -- | -- |
| Plan reviews (done) | Junie CLI | The terminal with a review's final answer; the plan diff between two versions in WebStorm's Compare Files |
| Step 0. Comments (done) | WebStorm | Local Changes diff of one file (`page-filters.tsx`) with comments gone and code untouched |
| 0 T | WebStorm test runner | The failing Playwright test, then green |
| 0 P | WebStorm, Chrome | Build output before and after P1 (entry chunk size) |
| 1 A | WebStorm debugger, Junie | For B1 (role share): a breakpoint in `players.tsx` with the wrong denominator in the Variables view; the failing unit test; Junie's fix diff; the passing test |
| 1 C, 1 E | WebStorm, browser | B12 veto copy and B11 focus ring: before and after on the page |
| 1 (any lane) | WebStorm | Find Usages of the old side-word copies, then the replacement preview |
| 2 N | WebStorm HTTP client | `/filters` and `/spots` requests with and without `window`, showing `scope.window` in the answer |
| 2 N | WebStorm, Junie | The new route tree (`routeTree.gen.ts` structure view); an old link redirecting in the browser address bar; Junie's review of the pull request |
| 2 C2 | WebStorm | Move refactoring dialog for one component out of `report-editor.tsx`; the file list before and after |
| 3 M, 4 | Chrome | The network panel request count on Start before and after P7 and P8; a performance trace of the backdrop before and after P4 |
| Every pull request | Air or Junie review, Qodana | The review comments and the Qodana result on the pull request |

Decisions get one screenshot each where they were made: the navigation choice (options A to D in this plan, with Junie's comments), `?vs` over `/matchup/$vs`, and which performance fixes went first.

## Known issues from the team (2026-12-13)

VAL, planned above:

- Start cards: the backend serves the league comparison, Start does not use it yet (Phase 1 lane B).
- Report editor: keyboard drag and the outline order after a mouse drag (Phase 1 lane C).
- Search boxes show no focus ring: B11 (Phase 1 lane E, Phase 3 lane S).
- Backend: Habits and Operator apply different privacy rules to "Operator rounds, attack 1/186" (lane D).

LoL app, outside this plan: the Vision "Where exactly?" table lists "Mid lane" six times; banned-champion icons wash out in the light theme; the Players tile's "3 of 5 kept" is unclear.

## Step 0: comments

The root `AGENTS.md` says to leave existing comments; this pass was asked for explicitly. Of 460 comments (`src` and `e2e`, generated files excluded): removed 278 from 60 files, kept 173, and left 9 in the three files still identical to the LoL app, which were not touched. Kept: lint pragmas, the `shortcut:` note, and comments that give a reason the code cannot show (privacy floor rules, browser and library quirks, accessibility, magic numbers). Removed: comments that restate the name or the code, history notes, section labels, and stale claims ("same file in both apps" where the files differ). Proof: every changed file parses to the same syntax tree (types included) before and after; `tsc -b`, lint (76 warnings, as before), 49 tests and the build pass. On 2026-12-15 the rest went too, on request ([#68](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/68)).
