# JetBrains tools

How we used JetBrains tools, with evidence. The story for judges is [AI_SHOWCASE.md](../AI_SHOWCASE.md); this file keeps the tool list and the session Log behind it.

## Tools

| Tool | Used for | Highlights |
| -- | -- | -- |
| Junie (CLI, Air) | coding agent: branch rebuild, merge, test-first fixes, comment cut | `7679d78` to `eb3c8ff`, `28ad786` to `96c85c3`, `dda0203`, `6d5e8ff` |
| JetBrains Air | agentic code review of `feat/backend` | [review](img/2026-12-09-air-review.png); findings and fixes below |
| DataGrip | read-only queries over the app database `backend/data/app.duckdb` | [feature coverage](img/2026-12-09-datagrip-feature-coverage.png), `backend/sql/` |
| PyCharm | run configurations, HTTP client, debugger | [HTTP client](img/2026-12-09-pycharm-http-client.png), [debugger](img/2026-12-09-pycharm-debugger.png), `backend/http/` |
| Qodana | PyCharm's inspections over the backend and on every pull request | `qodana.yaml`, `.github/workflows/code_quality.yml` |

## Evidence in this repository

| Where | What it shows |
| -- | -- |
| `.idea/inspectionProfiles/` | shared project inspection profile |
| `.air/review/review-prompt.md` | the checklist for Air code review |
| `.agents/skills/` | twenty-six review, TDD, debugging, verification, code-style, performance, SQL, API, accessibility and AI-debt skills (Python, TypeScript, React) Junie loads (MIT, sources pinned) |
| `.junie/commands/check.md` | `/check`: every CI check in order |
| `qodana.yaml` | PyCharm's inspections as a Qodana run (community Python linter) |
| `.run/` | Python run configurations for the CLI: debuggable, startable from PyCharm's MCP server |
| `.idea/dataSources.xml`, `.idea/sqldialects.xml`, `backend/sql/` | the read-only DataGrip connection to the aggregate app database and the queries that cross-check the API |
| `.junie/rules/project.md` | Junie rules: commit and pull request attribution, tasks, this Log |
| `.aiassistant/rules/` | AI Assistant project rules |
| `AGENTS.md`, `backend/AGENTS.md`, `frontend/AGENTS.md` | guidelines that Junie and Air agents follow |
| The plan and task list | the spec-driven workflow JetBrains recommends for Junie; kept in the research archive outside the repo |
| Commits | `git log --grep "Co-authored-by: Junie"` and `git log --grep "Assisted-by:"` |
| Pull requests | the JetBrains tools ticked in each description |
| `CHANGELOG.md` | every change, generated from the commits |
| `docs/img/` | screenshots, named `YYYY-MM-DD-tool-topic.png` |

## Log

Paths in an entry are as of its date.

One row per notable session, newest at the bottom. Keep cells short; details belong in the pull request.

| Date | Who | Tool | Task | What it did | Kept or changed | Evidence |
| -- | -- | -- | -- | -- | -- | -- |
| 2026-11-29 | bury7 | Junie | Draft the plan and task list | Filled in the approach and three phases mapped to the requirements; wrote the phase tasks with checkpoints | Kept the phases and most tasks; trimmed the approach, fixed phase links and owners, added map outlines and the generated API hooks | plan and tasks (research archive) |
| 2026-11-29 | Junie | Junie | Clarify Riot IP and asset rules | Checked Riot's General Policies and aligned asset guidance with this coach-facing analytics tool | Kept | [AGENTS.md](../AGENTS.md) |
| 2026-11-30 | bury7 | Junie | Review project setup changes | Reviewed the documentation and tooling patch, restored post-merge dependency sync, and excluded machine-specific IDE settings | Kept the phased plan; corrected frontend guidance and the shared IDE evidence description | plan and tasks (research archive) |
| 2026-12-09 | bury7 | Junie CLI (headless, default model mix) | Land the backend on a clean branch | Rebuilt the 95 local commits as 12 area commits on `feat/backend` in a worktree, kept both tools' trailers, proved an empty diff against the source, ran unit tests (90 pass), the OpenAPI check and prek. 63 model calls, about $0.10 | Kept | `feat/backend` (`3df0efd` to `ec0a67f`) |
| 2026-12-09 | bury7 | Junie CLI (headless) | Investigate a DataGrip finding: veto answers for 17/146 teams, matchup 144/146 | Traced both from the code: veto needs 2+ series with recorded steps, matchup rows are optional pair counters. Pinned the 404s with synthetic tests, relabelled the SQL column, documented it; 243 tests pass. Also noticed `hide()` lost the unit of hidden rates | Kept, checked by Claude Code | `backend/tests/integration/api/test_team_routes.py` |
| 2026-12-09 | bury7 | Junie CLI (headless) | Fix the bug Junie noticed: a rate hidden by the one-game-remainder rule always showed unit "maps" | Failing test first, one-line fix, `EXPORT_VERSION` 12; 244 tests pass; re-exported (leak scan clean). 56 model calls, about $0.10 | Kept | `backend/tests/unit/export/test_remainder.py` |
| 2026-12-09 | bury7 | Air (Junie agent) | Review `feat/backend` against `origin/main` | 13 min; read the code with 3 subagents, wrote throwaway synthetic tests to confirm leads (removed after), posted ~40 review comments. Verdict: needs changes; lead finding: kill positions from excluded games reach the map outline. Leads checked by hand before any fix | Kept as the fix list | `docs/img/2026-12-09-air-review.png` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Fix the five worst Air review findings, verified by reading the code first | One test-first commit each: a habit rate resting on one map is hidden; `ingest`/`export` refuse outputs that would ship raw data or overwrite the build; a unique export temp file removed on failure; players without a roster handle skipped instead of crashing the export; the runner-up never shown as the main Operator holder. `EXPORT_VERSION` 13; 257 tests pass. 159 model calls, about $0.39 | Kept, diff checked by Claude Code | `7679d78` to `eb3c8ff` |
| 2026-12-09 | bury7 | DataGrip | Schema and feature coverage of the app database | Explorer, exported diagram, and `feature_coverage.sql`: veto stored for 17 of 146 listed teams, matchup pair rows for 144; Junie traced both to expected rules (above) | Kept | [coverage](img/2026-12-09-datagrip-feature-coverage.png), [diagram](img/2026-12-09-datagrip-schema-diagram.png), [schema](img/2026-12-09-datagrip-schema.png) |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Merge `main` into the backend branch | Merged `origin/main` (an older guidance commit) with 11 conflicting files: kept the branch's versions and one still-true line from main, left the archived plan docs out, proved no conflicts remain; unit tests and prek pass | Kept | `dda0203` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Cut code comments to the why | 436 to 222 comment lines across 46 files, `shortcut:` notes, pragmas and the export history kept; 257 tests and prek pass. 276 model calls, about $0.63 | Kept; Claude Code compared every changed file's syntax tree before and after: no code changed | `6d5e8ff` |
| 2026-12-09 | Junie | Junie | Complete Air backend review fixes | Added synthetic regressions and fixes for atomic build writes, stale-export startup checks, spot ranking, decided-round counts, and excluded-only map outlines; confirmed the map/cache fixes were already committed on this branch. 263 tests pass | Kept, diff checked by Claude Code | `28ad786`, `96ec196`, `6884225`, `d8fd609`, `d4d6f0f`, `f5786e9`, `c9b0bff`, `eb8e42e` |
| 2026-12-09 | Junie | Junie | Complete remaining Air backend review fixes | Added synthetic regressions and fixes for reversed-kill Operator tracking, veto rates, hidden matchup totals, key collisions, rate-limit identity/eviction and demo credentials/layers; bumped `EXPORT_VERSION` to 15 | Kept, diff checked by Claude Code | `f7ef7b1`–`96c85c3` |
| 2026-12-09 | bury7 | PyCharm HTTP client | Run the team requests with their response tests | `backend/http/team.http` against the served app database (export version 15): every response test passed | Kept | [screenshot](img/2026-12-09-pycharm-http-client.png) |
| 2026-12-09 | bury7 | PyCharm debugger | Step into a live matchup request | Debugged `val-scout serve`, stopped in the matchup route (`api/routes/team.py:95`) before any stored answer loads, so the screenshot shows only the request (team, window, opponent) | Kept | [screenshot](img/2026-12-09-pycharm-debugger.png) |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, read-only) | Fact-check `AI_SHOWCASE.md` and this file against the repository | Checked 108 claims with git, the file tree and the test suite; flagged wrong commit ranges, an overstated Qodana scope, the Junie Action secret gate, the error codes `errors.http` covers and the screenshot wording | Kept the corrections | `25f4f27` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, separate worktree) | Finish the remaining 12 Air review findings | Added synthetic red-green backend and demo tests; fixed ingest state updates, window rollups, nearby cast support, hidden timing stances, catalog validation, finding locations, veto reversals, build-derived window membership, event key collisions and demo reconnect/rate rendering. Bumped `EXPORT_VERSION` to 16; did not run ingest or export | Kept, diffs checked by Claude Code; the real export's leak scan then caught a remainder from the window-level keep, fixed in `09056c9` | `3fdc236`–`23e9442` |
| 2026-12-10 | Junie | Junie | Fix Qodana findings from the pull request run | Renamed shadowing names and changed the flagged container constructions to literals without changing behavior; retained the public NamedTuple `_replace` calls | Kept | `backend/src/val_scout/`; `backend/tests/` |
| 2026-12-10 | bury7 | Qodana Cloud | Analyse the pull request | 17 new notices, no warnings; Junie Lite fixed them, a local Qodana run in Docker then showed 0 | Kept | before: [comment](img/2026-12-10-qodana-pr-comment.png), [Qodana Cloud](img/2026-12-10-qodana-cloud.png); after: [comment](img/2026-12-10-qodana-pr-comment-after.png), [Qodana Cloud](img/2026-12-10-qodana-cloud-after.png), `932072b` |
| 2026-12-10 | zdtexus | Junie | Review PR #4 tzdata fix | Plausible fix; lock passes. Windows export unverified; version floor and Vercel dependency guidance need clarification | Fixed the Vercel dependency list in `backend/AGENTS.md`; kept the floor; the Windows export had already passed on Windows 11 (leak scan clean) | PR #4; `uv lock --locked` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, read-only) | Review the meta window (latest patches until 5 maps) before commit | Read the diff and decision; checked privacy, patch order, the SQL union and the default fallback. Found one real hole: an event without a year can span two seasons, so a unit split per event could leave one map against a season | Kept: Claude Code wrote the failing test, then split the units by season too | `test_meta_window_never_leaves_one_map_of_a_season_in_an_event` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, read-only) | Find why `val-scout export` takes 22 minutes | Read the export, leak scan, claims check and spot search without running them; ranked the claims recount repeating the export's work first and the spot search second, each with a fix and a proof (row-for-row table comparison) | Kept: a cProfile run confirmed both (spots 1513 of 1840 s, half of it in the recount); Claude Code fixed them, 1327 s to 907 s, every table identical | `spot_hits`, `shares`, `claims.check(conn)` |
| 2026-12-10 | bury7 | Junie | Fix the Qodana `units` shadowing notice in `rows.py` | Renamed the local set to `meta_units`, preserving its behavior and the `units()` function | Kept | `backend/src/val_scout/services/rows.py` |
| 2026-12-11 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/operator-pickups` for correctness and privacy | Read the diff, ran the focused tests and ruff. Found one real hole: a killer with no loadout row counted as a pickup (unknown state read as no Operator) | Fixed: the killer must have a loadout row, with a red-green test | `backend/src/val_scout/services/operator.py` |
| 2026-12-11 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/economy-table` for correctness and privacy | Read the economy aggregation, remainder relations and tests. Found one real hole: the wins left by the buys over the maps' round wins reveal a hidden one-round buy's result | Fixed: an `economy_won` relation on `x`, with a unit test | `backend/src/val_scout/export/remainder.py` |
| 2026-12-11 | bury7 | Junie CLI (Junie Lite, read-only) | Review `test/filters-every-route` | Ran the new test and read the diff. Found one gap: a valid opponent was never checked, only refused when unknown | Fixed for the matchup (the pair swaps the answer); the sheet and the veto plan stay refusal-only, as the guide says | `backend/tests/integration/api/test_filters_every_route.py` |
| 2026-12-11 | bury7 | Junie CLI (Junie Lite, read-only) | Code-quality pass over `backend/src` with the vendored Python skills | Read the code, ran ruff and ty. Two findings: an unused `Rate.with_game_samples` (the file is shared text with the League of Legends app, which uses it) and a comment restating the `connect(...)` call in `create_app` | Kept the comment fix; rejected the dead-code one, since the file stays identical in both apps. Claude Code's own ruff and vulture sweep found nothing else | `backend/src/val_scout/api/app.py` |
| 2026-12-11 | bury7 | Junie CLI (Junie Lite, read-only) | Review `perf/pipeline-speed` for correctness and byte-identical output | Read the lazy feed lines, the per-map workers, the spot indexes and the answer snapshot; ran the focused tests. Found one real hole: the unparsed lines' full/partial counts were read as compact JSON text, so a spaced flag would change the ingest report | Fixed with a red-green test: a line is counted as text only when its flags, states and states with content agree; any other line is parsed as before | `backend/src/val_scout/ingest/stream.py` |
| 2026-12-11 | bury7 | Junie CLI (Junie Lite, read-only) | Review `fix/veto-plan-own-windows` for correctness and privacy | Read the diff, ran the focused tests and the contract check. Found one real gap: without `window`, an unknown team repeated as `opponent` gave 422 instead of 404; also stale route wording. Its holdout finding is by design (the held-out meta variant gives both teams one window so the three variants stay comparable) | Fixed the error order with a test, and the wording | `backend/src/val_scout/api/policy.py` |
| 2026-12-11 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/last-games` for ordering, the one-game remainder rule and test gaps | Read the diff and ran the focused tests (18 passed). Two notes: a series with one undated map sorted as the oldest because a null start was replaced by the minimum date; and no test listed a blocked cut as unavailable | Fixed both: undated maps count only when none is dated, and a test lists `last-10` (11 maps, one unit) as unavailable with kind `last` | `backend/src/val_scout/services/rows.py` `last_plan`; `test_a_cut_the_remainder_rule_blocks_is_listed_as_unavailable` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, writes) | Make the last-N keys team-only, test-first | Wrote parameterised tests (`filters` with an opponent, `matchup`, `veto_pair` refuse `last-5`, `last-10`, `last-20` with `window_not_found`), then the one check in `RequestPolicy.filters`; committed itself with its trailer. It also reworded the existing last-window test to use a catalog that holds all three keys | Kept after Claude Code read the diff | `3bd6faa`; `backend/tests/integration/api/test_patch_windows.py` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/opponent-utility-operator` for privacy | Read the slice windows, export, scan and API paths and ran 6 slice tests. One finding: timing rates are not in `WINDOWED`, so a window against its slice (and any window against another) is not settled for the timing answers, and the map-job answers are added after the writer's settlement | Verified true; it predates the slices (the same gap holds for a season against all), so it is not fixed in this pull request and is listed as a limit in decisions.md section 14 | `backend/src/val_scout/export/remainder.py` `WINDOWED` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, writes) | Test the opponent windows in the remainder code, test-first | Wrote a tree test (opponent windows group under their base window) and a parametrised test that a slice is hidden only when one round is left (9 against 8 hides it, 10 against 8 does not); committed with its trailer | Kept after Claude Code read the diff | `e504806` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, writes) | Write the failing tests for the Operator holder agents, test-first | Wrote the service test (jett 3/6, omen 2/6 rounds, sova held on one map left out, Oscar empty), the `by_agent` remainder relation test and the one-round hiding test, ran them red, committed with its trailer. Its test fixed the tie rule: with equal samples the smaller x is hidden | Kept; Claude Code then wrote the service and the relation | `4ed0d2b` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/operator-agents` for the floor and remainders | Read the diff and ran 52 tests; reported 0 findings. It did not see that three loadout rows have no team-round row, which made an agent's rounds exceed the rounds held; the real export failed on it (`Rate` x above n) | Fixed by joining the team-round table, with a red-green test (`test_operator_orphan_rounds.py`) | `backend/src/val_scout/services/operator.py` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, writes) | Write the counter thresholds and rules with their tests, test-first | Wrote `core/counters.py` (the thresholds in one place), the five pure rules and `compose` in `services/counters.py` and 293 lines of unit tests (just under, at, hidden and thin cases per rule, ordering), red then green; committed with its trailer | Kept after Claude Code read the diff; Claude Code wrote `from_answers`, the route and the contract | `3d29440` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/anti-strat` (route, `from_answers`, thresholds) | No defect found in the stored-answer composition, hidden or floor gating or the 404 handling. Two test gaps: no direct `from_answers` tests (missing overview, missing optional answers, reads), and the threshold values and `MIN_SERIES` not pinned | Fixed both with tests | `backend/tests/unit/services/test_counters.py`, `backend/tests/unit/core/test_counters.py` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, writes) | Patches by scope, test-first | Wrote `tests/unit/export/test_answers_patches.py` (two seasons and events, a patch spanning two events, a patch under the floor), ran it red, then rewrote `_patches` so each entry carries `seasons` and `events`; committed with its trailer | Kept after Claude Code read the diff | `e129acd` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/filters-aliases` for the floor and the aliases | No defect found; 39 focused tests passed. One test gap: no end-to-end check that every alias answers as its window and no unavailable key does | Added `test_every_alias_answers_as_its_window_and_no_unavailable_key_does`; running it against the real export also showed that equal windows can differ in a cell the remainder rule hides, so the check compares the maps and rounds | `backend/tests/integration/api/test_patch_windows.py` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review `feat/judge-weapon` for bugs and missed weapon lists | Found the enum, export paths, ingest and contract consistent. Three notes: aggregated GRID measurements in `docs/decisions.md` section 18, the demo page asks only for the default weapon, and the route test allows a filled timing layer for the Outlaw alone | None applied: the measurements are aggregates (allowed), the demo has no weapon picker for any weapon (frontend scope), and the Judge layer is tested in `test_the_judge_has_its_own_stances_and_layer`; the route test's fixture has no Judge positions | `backend/tests/integration/services/test_operator_timing.py` |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review PR #35, the removal of the PDF sheet endpoint | Searched the diff against `origin/main` for `sheet_pdf`, the removed dependencies (fpdf2, pypdf, fonttools) and PDF mentions: no remaining references, no findings, no edits | Nothing to change | PR #35 |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review the one-scope branch (PR #37) against `origin/main` | Found no missed team routes and ran 79 targeted tests (passed). P1 privacy floor: opponent map counts in `/filters` were published without settling against the window's maps. Standards: `casts_total` and `casts_drawn` are bare counts | P1 fixed in `6a84990` (writer settle, leak-scan check, unit tests). Standards note accepted: the two counts together are the sample | PR #37 |
| 2026-12-12 | bury7 | Junie CLI (Junie Lite, read-only) | Review the Last N with an opponent fix (PR #38) | Read-only review found no bugs | Nothing to change | PR #38 |
| 2026-12-12 | bury7 | Junie (junie-lite, read-only review) | Frontend `start-ux`, `start-overview`, `humanize` | The commit `30867c6` carries the Junie trailer: the first-visit team dialog reaches Start from any page and keyboard focus stays after picking an opponent. The number of findings is not recorded | Fixed in `30867c6` | `git log --grep=Junie` on `feat/design-system` |
| 2026-12-12 | bury7 | Junie (junie-lite, read-only review) | Frontend `compact-sheet` | `851c995` applies the review findings: print waits for the report, hidden rates keep their words, the minimap has a text label | Fixed in `851c995` | `851c995` |
| 2026-12-12 | bury7 | Junie (junie-lite, read-only review) | Frontend `filters-v2` | `5718622` applies the review findings: privacy-hidden counts are not read as 'none', error buttons find the Against filter, opponent greying follows the picked map; the e2e `openFilters` helper is idempotent | Fixed in `5718622` | `5718622` |
| 2026-12-12 | bury7 | Junie (junie-lite, read-only review) | Frontend `part-b` | `e36a5ac`: Utility rows filter through a real button, the Spots agent filter meets the 24 px target | Fixed in `e36a5ac` | `e36a5ac` |
| 2026-12-12 | bury7 | Junie (junie-lite, read-only review) | Frontend `report-drag`, two review rounds | Round 1 (`9cc8fe9`): per-list tile keys, focus kept after Delete, the planning board badge prints its unit. Round 2 (`ec07931`): a drop on the board never deletes, a click on a grip moves a tile one place (WCAG 2.5.7), board tokens set `touch-action: manipulation` | Fixed in `9cc8fe9` and `ec07931` | `9cc8fe9`, `ec07931` |
| 2026-12-12 | bury7 | WebStorm (`get_file_problems`) | Check `frontend/src/routes/operator.tsx`, `filter-panel.tsx` and `page-filters.tsx` | No errors in the three files | Nothing to change | tool output of the session |
| 2026-12-12 | bury7 | PyCharm (`get_file_problems`) | Check `backend/src/val_scout/core/last.py` | No problems | Nothing to change | tool output of the session |
| 2026-12-12 | bury7 | DataGrip | Read-only connection to the local `backend/data/app.duckdb` | The connection was listed. One query timed out while the API held the file | None | tool output of the session |

## Air review findings and their fixes

The Air review of `feat/backend` (2026-12-09, [screenshot](img/2026-12-09-air-review.png)) left about 40 comments. Claude Code checked each against the code before any fix; Junie fixed the real ones test-first.

| Finding | Outcome |
| -- | -- |
| Kill positions from excluded games reach the map outline | Fixed: `28ad786`, `6884225`, `eb8e42e` |
| A habit rate resting on one map is published | Fixed: `7679d78` |
| Ingest or export can write over the deployable database or the build | Fixed: `0574314` |
| The export temp file is fixed, shared and left behind on failure | Fixed: `178e7a7` |
| A failed re-ingest empties the build | Fixed: `d8fd609` |
| Only some routes check the export version | Fixed: `d4d6f0f` |
| A player missing from rosters crashes the export | Fixed: `1150738` |
| The runner-up is shown as the main Operator holder | Fixed: `eb3c8ff` |
| A cast rate can exceed its rounds and abort the export | Fixed: `c9b0bff` |
| Spots are filtered for the floor after the top 8 are taken | Fixed: `f5786e9` |
| A reversed kill loses the Operator holder | Fixed: `f7ef7b1` |
| Veto pick rates compare different series | Fixed: `bb079c8` |
| A hidden side still counts in the matchup total | Fixed: `067c8e7` |
| Team and player keys can collide | Fixed: `ab48aab` |
| The cache key sorts repeated query values | Fixed: `96ec196` |
| A forged forwarding header bypasses the rate limit | Fixed: `84daba4` |
| The demo sends its password to another API origin; the defense layer shows attack positions | Fixed: `96c85c3` |
| The branch conflicts with `main` | Fixed: `dda0203` |
| Side totals can leave a one-game remainder | Not a bug: units keep 2+ maps per team, map and event |
| The schema advertises `agent` and `player` parameters | Not a bug: no route declares them |
| The leak scan misses columns and JSON keys | Not a bug: keys are scanned recursively, every text column is scanned |
| Supplemental casts replace feed casts | By design: the supplement carries the casts the feed misses |
| The frontend client is stale | Frontend is owned by its developer; the contract is current |
| Ingest envelopes filtered before updating series state | Fixed: `3fdc236` |
| Rollups filter by season/event after aggregation; player eligibility differs | Player eligibility fixed in `d84b6df`; its window-level keep let `all` minus its seasons leave one map on real data, so units stay per event (`09056c9`) |
| Nearby casts rank before distinct-game support is checked | Fixed: `66f853e` |
| A hidden one-game timing rate still exposes its stance | Fixed: `691bd60` |
| Catalog counts and hidden series records do not match kept units | Fixed: `48bc297` |
| Leak-scan locations echo rejected identifiers | Fixed: `50c1c86` |
| Reverted veto steps remain in the sequence | Fixed: `b37219a` |
| Veto holdout: a verdict group of one series printed its outcome; equal start times could see each other | Fixed: `022211a` (the other two findings, no-data counted as `too_few` and each team read in its own window, are documented in `docs/decisions.md` section 9) |
| Season/event membership is inferred from display-key regexes | Fixed: `17c4ce7` |
| Event keys collide for a team | Fixed: `0fd1109` |
| Empty demo team list and reconnect retain stale state | Fixed: `0360f51` |
| Hidden rates and errors are rendered as missing data | Fixed: `1b6638d` |
| Nearby cast rate objects render as `[object Object]` | Fixed: `23e9442` |
| Aggregated GRID measurements in tracked docs | Not a bug: aggregates are allowed by `AGENTS.md`; no change |
| Map slices of the Operator answer: the league opening duels were not subtracted across maps (one duel could be left) | Fixed: `across_slices` includes the league cells; test in `tests/unit/export/test_remainder.py` |
| One scope (Junie Lite, 2026-12-12): `/filters` `opponent_maps` counts were published without settling against the window's maps, so a window minus its listed opponents could leave one map | Fixed: `6a84990` (`settle_counts`, leak scan `one_game_remainder`, `tests/unit/export/test_opponent_counts.py`) |
| One scope (Junie Lite): the utility layer's `casts_total`/`casts_drawn` are bare counts, not `x/n` | Accepted: the pair is one sample (drawn of total casts), named as the brief asked; the page prints "73 of 110 casts drawn" |
