# Frontend refactor plan (VALORANT)

Scope: `frontend/` of this repo. Plan v5, 2026-12-13, after three Junie reviews (the first ran two passes; the third on performance) (log in `docs/jetbrains.md`). Only change made so far: unneeded comments removed (step 0). Every other step is a proposal. Line numbers are after step 0.

Baseline: `tsc -b` clean, `npm test` 49 tests in 14 files pass, `npm run lint` 76 warnings (71 `only-export-components`), `npm run build` passes.

## Findings

### Bugs (fix first, each with a test)

| # | Bug | Where |
| -- | -- | -- |
| B1 | Role share denominator: every player adds their `maps.n` (the team's maps), so a substitute counts as if they played every map and role shares come out too low | `routes/players.tsx:64-70` |
| B2 | The Utility "player" filter keeps abilities by `top_player`, then still draws every player's casts; a second caster of the same ability disappears from the list | `routes/maps.utility.tsx` row filter and `points` |
| B3 | Side, agent, player and ability filters narrow the map and the list but not the verdict and KPIs above them (an attack-only map under a defence sentence); on Utility the side filter leaves the list unchanged too | `routes/spots.tsx`, `routes/maps.utility.tsx` |
| B4 | `sameCut` treats two windows with the same map count as the same window, so the head can name the wrong window | `components/scout/page-filters.tsx:26` |
| B5 | Matchup says "your team has no maps" for every `invalid_opponent`, also for a self-match or Last N | `routes/matchup.tsx` `noMaps` |
| B6 | Head to head shows the side-by-side spots only for maps with a counter hit | `routes/matchup.tsx` `hitMaps` |
| B7 | Start: "no finding" shows before the Operator timing request has answered (`pending` leaves it out) | `routes/index.tsx` `Start` |
| B8 | No default map (a failed overview, or a window with no maps) leaves Spots and Utility blank and Start tiles loading forever | `page-filters.tsx:54`, `routes/spots.tsx`, `routes/maps.utility.tsx`, `routes/index.tsx` tiles |
| B9 | Partial totals shown as whole: Start's "Maps won" and "Rounds won" (answers and the Maps tile) and the report's analysed rounds sum published rows only and do not say rows were left out (Overview does) | `components/scout/answers.tsx`, `routes/index.tsx` `MapsTile`, `routes/report.tsx`, `dash.tsx` `sumRate` |
| B10 | `useYourTeamOff` is `ready` on any HTTP answer; on a 429 the remembered team fills in unchecked. With storage blocked, "My team is not in the data" does nothing | `page-filters.tsx:38`, `team-picker.tsx` `NeedOpponent`, `useMyTeam` |
| B11 | Search boxes show no focus ring. The team list input has none at all; the team picker and filter inputs put it on the parent label (`focus-within`), which the team reports as not visible: check in a browser | `team-list.tsx:31`, `team-picker.tsx:33`, `filter-panel.tsx:108` |
| B12 | Veto says "your team bans first", but the plan's first step is the scouted team (`VetoWho.team` first in `backend/.../services/veto_plan.py`) | `routes/veto.tsx:109` |
| B13 | Report drafts: storage full or blocked loses them silently; applying a template replaces notes and boards with no undo; a template carries x/n badges copied from another team's report; edited text is saved only on blur, so closing the tab while typing loses it | `lib/report-store.ts` `write`, `components/scout/report-editor.tsx` `Editable`, template apply |
| B14 | Start answers: the utility rate counts rounds on that agent and side, not all team rounds; the "after 20 s" rate is built as the complement but keeps the "before" confidence range; defence-only holder timing is worded as both sides and tied to one player; a failed or thin answer reads as "no data"; card links drop the map they were built on, so the page opened can show another map | `components/scout/answers.tsx`, `start-blocks.tsx` `SureCards`, `routes/index.tsx` |
| B15 | Recent window chips overwrite the map's own greyed reason and call dropped maps "games" | `components/scout/window-fields.tsx` `lastChoices` |
| B16 | Map heat view has no keyboard access; past 60 marks the dots leave the tab order; table-row pinning is mouse only | `components/scout/map-view.tsx`, `routes/spots.tsx` |
| B17 | Filter menus use plain `keepPreviousData`, which skips the team-aware placeholder of `ScoutClient`: after a team switch the menus show the previous team's opponents and counts for a moment | `components/scout/page-filters.tsx` `useFilterFields`, `lib/query.ts` |
| B18 | An error that names the `against` team can remove `opponent` instead when both are set | `components/scout/error-screens.tsx` `CUTS`, `ErrorNotice` |
| B19 | The intro keeps its animation frame loop running after it hides, and a late image load can start a second loop | `components/scout/intro.tsx` |
| B20 | A map change keeps the previous map's answer as placeholder (`teamsOf` ignores the map), so the new minimap draws the old map's spots until the answer arrives | `lib/query.ts` `teamsOf`, `routes/spots.tsx` |
| B21 | Operator pins and hover survive a map change | `routes/operator.tsx` `Timing` |

### Performance

Measured with `vite build --sourcemap` (sizes per module in the entry chunk) on 2026-12-13; the rest from reading the code, checked against Junie round 3.

| # | Problem | Cost | Fix |
| -- | -- | -- | -- |
| P1 | `shell.tsx` imports `LICENCE` and `riotNotice` from `report.tsx`, which imports the report editor: dnd-kit and the editor load on every page | Entry chunk 736 kB (240 kB gzip); dnd-kit 44 kB, `report-editor.tsx` 31 kB, `report.tsx` 5 kB of it | Move the two strings to `lib/notices.ts`; check the entry shrinks |
| P2 | `motion` for the nav indicator, one list and `MotionConfig` | `motion-dom` 118 kB plus `framer-motion` 15 kB in the entry | CSS transition for the indicator and the list; drop `motion` if nothing else needs it |
| P3 | `report-editor.css` imported in `main.tsx` | 17.6 kB of CSS on every page | Import it from the report route |
| P4 | Backdrop canvas (`backdrop/engine.ts`, `scenes/contour.ts`) redraws full screen at device pixel ratio up to its FPS cap for as long as the page is open; the first pointer move can stamp one point 1,000+ times | Continuous CPU and GPU on laptops | Stop when idle, cap resolution, fix the stamp count |
| P5 | Intro loop keeps drawing after it hides (B19) | ~10k cells a frame at 1080p until reload | Stop the loop on phase change |
| P6 | `main.tsx` reveal MutationObserver runs `querySelectorAll` over the whole document on every DOM change (tooltips, hover rows) | A full scan per mutation batch | Observe added nodes only; unobserve removed ones |
| P7 | `/filters` is asked with three keys for the same answer: no params (`usePageWindow`, `useScouting`), `{ window: undefined }` and `{ window: meta }` | Extra requests per page | One key: drop undefined params before calling the hooks |
| P8 | Request waterfall on map pages: `/filters` then overview then the page answer then the map outline | Four round trips before the map draws | Prefetch overview and outline in the route loader once the team is known |
| P9 | Report asks for Operator timing once per map after the sheet arrives | One extra request per map | Put the holder's main cell in the sheet answer (backend) |
| P10 | Utility row hover rebuilds the marks and repaints the heat canvas | ~68k pixels per hover on a 520 px map | Hover changes highlight only; repaint on data change |
| P11 | Pin reset with setState during render (Spots, Utility) | An extra render per filter change | `usePin` keyed by the filters |
| P12 | Flag SVGs: `mx.svg` 85 kB, `es.svg` 81 kB, drawn at 16 x 12 px | 166 kB for two tiny flags | Optimise with svgo or use small PNGs |
| P13 | A 429 or other JSON error is cached as a successful answer for the 5-minute `staleTime` | Recovery waits up to 5 minutes | Treat non-200 answers as errors in the query function, or `staleTime: 0` for them |
| P14 | 10 dependencies never imported: `ai`, `@ai-sdk/react`, `react-markdown`, `remark-gfm`, `recharts`, `d3-scale`, `d3-scale-chromatic`, `simpleheat`, `zod`, `class-variance-authority` (and the matching `@types`) | Install and CI time, audit noise; not bundle size | Remove from `package.json` |

Starting request counts with a cold cache, from Junie round 3 (estimates): Start about 18, Operator 10, Utility 10, Spots 9, Report 5 plus one per map.

### Duplicated rules

| Rule | Where | Fix |
| -- | -- | -- |
| Default window | `usePageWindow` (`page-filters.tsx:19`), `useScouting` (`use-teams.ts:13`), `useStart` (`routes/index.tsx:29`), `components/scout/report.tsx:18`, `page-filters.tsx:98` | The API default is the meta window, else the team's latest season, and with an opponent the pair's own fallback (`backend/.../api/deps.py` `WindowKey`, `policy.py`); the frontend copies fall back to `all`. One `usePageWindow` that takes the meta value from `/filters` for the first request (Spots, Utility and Report need a window before they can ask) and shows `scope.window` from the answer in the head. Start's `all` and Veto's unset window are deliberate and stay. |
| Default map | `useMapOrDefault` (`pickers.tsx:8`), `usePageMap` (`page-filters.tsx:54`) | Same ranking without an opponent; `usePageMap` also handles `against`. Start tiles move to `usePageMap` with Start's window (`all`) passed in, or they pick the meta window's busiest map. Answers keeps its own rule (busiest Operator map) on purpose. |
| Side words | `SIDE` (`routes/index.tsx:26`, `counter-lines.tsx:10`), `sideName` (`spots.tsx:26`, `map-view.tsx:51`), `noteName` (`accuracy.tsx:29`), 12 inline ternaries | `sideWord(side)` in `lib/format.ts` |
| Agent portrait path | `maps.utility.tsx:125` (`norm`), `spots.tsx:115` (regex), `operator.tsx:135`, `report.tsx:163` (raw key) | `portrait(agent)` in `lib/val-assets.ts` |
| Spot grid 20 | `matchup.tsx:168`, `report.tsx:24` | Matchup and Sheet answers carry no `grid`; add it to the contract (backend) before dropping the constants |
| Pin reset during render | `spots.tsx:41`, `maps.utility.tsx:58` | One `usePin(deps)` hook |
| Buy labels | `operator.tsx:23`, `overview.tsx:17` | One `BUY` |
| Strongest side | `routes/index.tsx` `useOperatorCard` and `OperatorTile` | One helper |

Not merged: Operator's "held enough" (side counts against `MIN_HELD`) and Report's (a solid per-map rate) are different rules; keep both until someone decides one policy.

### Type escapes

- 28 `as never` (on 26 lines). Orval query options: the generated options spread the caller's `enabled` after the team check, so a helper must combine both: `enabled: !!team && !!map`, never a bare `true`. Better: orval `override.query` so no cast is needed. `Link search={search as never}`: goes away with the team in the path.
- `__root.tsx:12` `team: undefined as unknown as string`.
- 3 `eslint-disable-line react-hooks/exhaustive-deps` (`intro.tsx:69`, `start-blocks.tsx:91`, `team-picker.tsx:295`); the last auto-navigates from an effect.

### Overloaded files

| File | Lines | Split |
| -- | -- | -- |
| `components/scout/report-editor.tsx` | 1110 | `report/dnd.ts`, `report/board.tsx`, `report/own-blocks.tsx`, `report/page-overflow.ts`, `report/panel.tsx`, `report/editor.tsx` |
| `components/scout/filter-panel.tsx` | 354 | `Control` (`:178`) and `FieldBody` (`:225`) render the same segmented group: one `Segmented`. `Select` to its own file |
| `components/scout/team-picker.tsx` | 339 | `team-grid.tsx`, `my-team.ts` (store), `need-opponent.tsx` |
| `components/scout/page-filters.tsx` | 218 | Hooks to `lib/page-scope.ts`; one small builder per field in `useFilterFields` |
| `routes/index.tsx` | 346 | Tiles to `components/scout/start-tiles.tsx` (readability only: the Query cache already shares equal requests) |
| `components/scout/dash.tsx` | 241 | `layout.tsx`, `icons.tsx`, `bars.tsx` |
| `main.tsx` | 83 | Reveal-on-scroll observer to `lib/reveal.ts` |

### Naming and dead code

- `opponent` means "your team" on Matchup, Veto and Report; `against` is the real opponent on Operator and Utility. Rename the first to `vs` in the URL only; the API keeps `opponent`.
- Nothing imports `OpponentSelect` (`pickers.tsx:6`), `Minimap` and `CellDots` (`minimap.tsx`), or `frameUV` (`heat-layer.tsx`). `pickers.tsx` holds no pickers.
- `windowLabel(value, _filters)` (`lib/window.ts:9`): unused parameter.
- Component names: `Method` in `routes/accuracy.tsx`, `Brief` in `routes/report.tsx`.

### LoL drift

`report-editor.tsx`, `report.tsx`, `report-store.ts`, `filter-panel.tsx`, `error-screens.tsx`, `helpers.ts`, `start.spec.ts`, `report.spec.ts`, `motion.css` differ from the LoL copies; `about.tsx`, `e2e/fixtures.ts`, `e2e/report-print.spec.ts` are still identical (step 0 left them untouched). Decide: share as a package, or accept the fork.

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
- Touches: `shell.tsx` links, `lib/nav.ts`, `useChooseTeam`, `teams.tsx` pick, `error-screens.tsx` and `start-blocks.tsx` links, about 25 `navigate({ to: '.' })`, and e2e: `app.ts`, `helpers.ts`, `pages.spec.ts`, `flows.spec.ts`, `baseline.spec.ts` (run apart from the main suite), `start-overview.spec.ts`, `start.spec.ts`, `spec.spec.ts`, `fix-review.spec.ts`.
- New e2e cases: canonical path, each old link, no team, unknown team, failed team list, back and forward, a saved draft, filters kept on team change.
- Stale e2e to fix first: `flows.spec.ts` and `fix-review.spec.ts` expect a sidebar team dialog (the sidebar now links to `/teams`); `team-picker.spec.ts` expects another dialog title.
- Open: should a remembered `my-team` refill `vs` after a team change drops it? Today it refills at once.
- LoL: keep its own routes and redirects (its root defaults to `cloud9-kia`, its Report needs an opponent, its `/summary` is a real page). Same shape later only if wanted.

## Steps

Each step is one pull request, checked by `tsc -b`, `npm run lint` (warnings only go down), `npm test`, `npm run build`, and the e2e suite.

0. Remove unneeded comments (done).
1. Fix the stale e2e tests (`flows.spec.ts` and `fix-review.spec.ts` sidebar dialog, `team-picker.spec.ts` title), so the e2e gate is green before anything else. Add a test that loads a report draft saved under today's key; it guards steps 4 and 5.
1. Bugs B1 to B21, one test-first commit each.
1. Shared helpers: side words, portrait path, buy labels, `usePin`, orval options without casts.
1. Default window from `scope.window`; Start tiles on `usePageMap`. Map pages must still load with no window in the URL (today they wait for one), and opponent-aware defaults (Operator, Utility with `against`) keep their own rule. Tests: same URL, same window on every page except Start and Veto; Start tiles on a team whose busiest map differs between `all` and meta; the draft test from step 1 still passes (the draft key holds the resolved window).
1. Team in the path, the `opponent` to `vs` rename and the old-link redirects in one pull request, with every URL assertion in e2e changed in the same commit and the new navigation tests added there.
1. Split the overloaded files, one file per pull request, no behaviour change.
1. Performance P1 to P14, each measured before and after (entry chunk size from the build, request count from the network panel, a performance trace for P4 to P6 and P10). P1, P3, P12, P14 first: small and safe.
1. Reveal observer out of `main.tsx`; delete `OpponentSelect`, `Minimap`, `CellDots`, `frameUV`; unused `_filters`.
1. LoL drift decision.

## Screenshots per step

Each step keeps a short visual record of how it was done: the diff, the debugging, and the choice made. Files go in `docs/img/` as `YYYY-MM-DD-tool-topic.png`; each one gets a row in the `docs/jetbrains.md` Log and a link in the step's pull request.

| Step | Tool | Capture |
| -- | -- | -- |
| Plan reviews (done) | Junie CLI | The terminal with a review's final answer; the plan diff between two versions in WebStorm's Compare Files |
| 0. Comments (done) | WebStorm | Local Changes diff of one file (`page-filters.tsx`) with comments gone and code untouched |
| 1. Stale e2e | WebStorm test runner | The failing Playwright test, then green |
| 2. Bugs | WebStorm debugger, Junie | For one bug (B1, role share): a breakpoint in `players.tsx` with the wrong denominator in the Variables view; the failing unit test; Junie's fix diff; the passing test |
| 2. Bugs | WebStorm, browser | B12 veto copy and B11 focus ring: before and after on the page |
| 3. Shared helpers | WebStorm | Find Usages of the old side-word copies, then the Rename or Extract refactoring preview |
| 4. Default window | WebStorm HTTP client | `/filters` and `/spots` requests with and without `window`, showing `scope.window` in the answer |
| 5. Team in the path | WebStorm, Junie | The new route tree (`routeTree.gen.ts` structure view); an old link redirecting in the browser address bar; Junie's review of the pull request |
| 6. Split files | WebStorm | Move refactoring dialog for one component out of `report-editor.tsx`; the file list before and after |
| 7. Performance | WebStorm, Chrome | Build output before and after P1 (entry chunk size); the network panel request count on Start before and after P7 and P8; a performance trace of the backdrop before and after P4 |
| Every pull request | Air or Junie review, Qodana | The review comments and the Qodana result on the pull request |

Decisions get one screenshot each where they were made: the navigation choice (options A to D in this plan, with Junie's comments), `?vs` over `/matchup/$vs`, and which performance fixes went first.

## Known issues to fix (from the team, 2026-12-13)

Frontend:

- VAL Start cards: the backend now serves the league comparison, but Start does not use it yet. Missing: the first map ban card (47/97 held, against 10/97 for the league); the repeated utility spot card; the matching rows in "How often these held", which still shows one row (`routes/index.tsx`, `start-blocks.tsx` `HeldStrip`).
- Report editor: sections do not move with keyboard drag, only with the arrow buttons. After a mouse drag the outline order may not match the sheet; seen in a headless browser, needs a check by hand (`report-editor.tsx` `Panel`, `SectionRow`).
- LoL Vision: the "Where exactly?" table lists "Mid lane" six times (LoL app).
- Light theme: banned-champion icons wash out until they cannot be recognised (LoL app).
- LoL Players tile: "3 of 5 kept" is unclear (LoL app).
- Search boxes show no focus ring (B11).

Backend:

- 7. VAL Habits publishes "Operator rounds, attack 1/186" while the Operator page hides it. Both must apply the same privacy rule.

## Step 0: comments

The root `AGENTS.md` says to leave existing comments; this pass was asked for explicitly. Of 460 comments (`src` and `e2e`, generated files excluded): removed 278 from 60 files, kept 173, and left 9 in the three files still identical to the LoL app, which were not touched. Kept: lint pragmas, the `shortcut:` note, and comments that give a reason the code cannot show (privacy floor rules, browser and library quirks, accessibility, magic numbers). Removed: comments that restate the name or the code, history notes, section labels, and stale claims ("same file in both apps" where the files differ). Proof: every changed file parses to the same syntax tree (types included) before and after; `tsc -b`, lint (76 warnings, as before), 49 tests and the build pass.
