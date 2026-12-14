# Decisions

How the backend runs: [backend-guide.md](backend-guide.md).

## 1. DuckDB storage, one data path

Accepted 2026-12-09. Replaces the Parquet and Polars tables with a local mode and a hosted mode.

The first backend read Parquet tables through Polars and had two read paths: a local mode over the full tables and a hosted mode over the exported app database. Two paths meant two sets of routes to keep equal, and Polars stayed in the Vercel bundle (the main dependencies measured about 181 MB).

- Ingest writes the build database `.cache/build.duckdb` (SQLAlchemy Core, tables in `dao/build_schema.py`). It holds licensed detail and never leaves the machine.
- `val-scout export` reads it through the services and writes the app database `backend/data/app.duckdb`: aggregates only, under the privacy floor (section 2), then the leak scan fails the export on any finding.
- The API reads only the app database (`dao/catalog.py`, `dao/answers.py`, `dao/counters.py`). There is no local mode and no hosted mode: `serve` and Vercel run the same app, and `serve` refuses to start without the app database.
- One endpoint per feature, values and codes only (no prose from the API).
- No polars, numpy, pandas or pyarrow anywhere: ingest and export use plain rows and DuckDB SQL (`jobs.py`, loaded by `cli.py` only when one of them runs). The API import never touches a dataframe library (`tests/unit/test_slim_import.py`).

Options, measured 2026-12-09 (Linux, Python 3.14), installed runtime dependencies of the API:

| Option | Runtime dependencies | Verdict |
| -- | -- | -- |
| Polars over Parquet | 175 MB | rejected: the largest wheel, and a second query language |
| DuckDB with SQLAlchemy Core | 66 MB for DuckDB, 97 MB in all | chosen |
| Standard library only (`json`, `gzip`) | 0 MB | rejected: smallest, but every filter and sum is hand-written Python over files |

Bundle, measured 2026-12-13: runtime dependencies from `uv export --no-dev --package val-scout --no-emit-project` (no dev group) 122 MB (uvicorn with its standard extras is a runtime dependency), `val_scout` source 0.2 MB, `app.duckdb` 64 MiB (answers packed per row, section 3), about 186 MB. Vercel's limits, checked 2026-12-09 at https://vercel.com/docs/functions/limitations: 250 MB uncompressed, 500 MB for Python functions, large functions (beta) up to 5 GB. The bundle is under both.

- The deploy is a local `vercel deploy` from `backend/` after `export`; CI has no GRID data. `.vercelignore` keeps tests, HTTP files and `.cache` out of the upload.
- The app database is replaced by a redeploy. A running server keeps the file it opened until it restarts.
- Windows, filters and teams are checked once against the catalog in the app database (`api/policy.py`), so an unknown value is a 404 or 422 code, not an empty answer.

Move the app data to remote storage when it passes 300 MB (the bundle would near the 500 MB Python limit with the 97 MB of dependencies), or when coaches need a data refresh without a redeploy.

## 2. Privacy floor and leak scan

The GRID licence (`LICENSE.md` in the data repo) counts as Data any derived dataset that "still contains or allows reconstruction" of the original (section 1), forbids uploading, mirroring or re-hosting it with a third party (section 3(a)) and allows results, statistics and charts (section 4(b)). A Vercel server is a third party, so the app database holds only aggregates that cannot be traced to one game. The values of the floor live in `core/floor.py`; the scan is `export/leak/`.

Rules:

1. **Windows, not dates.** Answers use windows: `all`, a season or an event. No date filter, no day counts.
1. **Smallest unit.** A team on one map in one event is published only if it spans at least 2 maps. A smaller unit is left out of every level, so no level minus another reveals one map.
1. **Map cells.** Positions become 500 cm cells, snapped to the cell centre; the layer grid is 20 per side and a cell is published only with n >= 8. The layer grid sits on the catalog minimap of the map, not on a box derived from the data: the transform was checked on every map in the data (attacker and defender buy-phase spawns inside the spawn rooms, planted spikes on the A/B/C sites, 99.9% of positions inside 0..1), and the transform numbers are the only part of the catalog kept (`core/minimaps.py`). The map ids in `frame.image` are public catalog ids, whitelisted by the leak scan.
1. **Rates.** Every rate is `x/n` with its unit and the thin flag (n < 8). A rate the floor removed is reported as hidden, not as zero.
1. **No identifiers.** No GRID IDs or UUIDs. Teams are slugs. Players are public handles, named only with 2 or more kept maps in the window (players list, Operator holder, spot players).
1. **No per-game lists.** No game, series, round or time columns, no lists in per-game order, no evidence lists.

The leak scan is the last step of `export` and runs in the tests. It fails on a forbidden column or JSON key, a date-shaped value or column, a GRID ID, UUID or long number that is not a season or a known handle, a rate or group over one game, a hidden rate that still carries counts, a map grid finer than 20, a cell under 8 samples or a coordinate that is not a cell centre, a row that rests on fewer than 2 kept maps, a unit that is not kept, and a one-game remainder (`one_game_remainder`, section 4). An e2e test serves the app database, calls every documented route and runs the same JSON checks on each answer.

## 3. App database shape: answers, manifest, version

Accepted 2026-12-09. Written the same way in the League of Legends app.

- One `answers` table keyed by `ANSWER_KEY = (feature, team, window, opponent, map)`, `""` where a part does not apply. The filters (per team and map) and the league-wide reference (empty key) are answers rows too; `AnswerKey` (`dao/answers.py`, fields in that order) builds every key and refuses a part it does not know; `AnswerDao.get(feature, **key)` and `AnswerDao.read(key)` (the 404s) go through it. A `suppressed` table marks keys the floor removed (404 `below_privacy_floor`).
- `catalog_windows` holds each team's kept maps per window (`team`, `window`, `games`); the request policy reads it, not an answer.
- Health comes from the `manifest` table (`version`, `data_cut`, `maps`, `teams`), not from an answer row.
- `core/rules.py` holds `EXPORT_VERSION`, bumped when an exported table or answer changes. `Catalog` compares it with the manifest on the first read and raises a `RuntimeError` naming `val-scout export`; `serve` runs that read before it starts and exits 1, so a stale file is never served silently.
- Each answer is stored as one zstd frame (`Packed` in `dao/app_schema.py`); the other columns keep DuckDB's default compression. Changed 2026-12-13 from DuckDB's zstd on every column, which compresses a vector of rows together: one lookup decompressed thousands of answers. Measured on the full export: 5.3 ms a lookup and 46 ms for the 24 answers of a sheet, against 1.1 ms and 1.7 ms packed; the API's slowest answers (sheet, counters) went from 235 ms to 87 ms. The file grew from 40 MB to 64 MB; unpacked it would be 424 MB, over the Vercel limit with the dependencies. The rows are written in primary key order.
- Nothing stored for a valid key is a 404 `no_games_in_window` (an absent resource), or `not_recorded` when the team's overview is stored for the same key (it has games, the data never recorded the feature: GRID records map vetoes for only 90 of 817 series, so 129 of 146 teams have no veto); 422 stays for contradictory input and values over their length limit.
- The app database path is anchored to the settings file (`backend/data/app.duckdb` from any directory, the same file on Vercel, where `backend/` is the project root).

## 4. One-game rule and remainders

Accepted 2026-12-09, the stricter of the two earlier rules. Any published `Rate` with n = 1 is hidden (`hidden` true, x = n = 0), whatever its unit: a count over one event can still be one map or one round. The helper is `one_game(n)` in `core/floor.py`; the export walks every answer (`export/privacy/settle.py`) and the leak scan fails a one-game rate that got through.

A total minus the parts published under it must be 0 or at least 2, else the subtraction gives one game back (a hidden part counts 0). The relations: a team's `all` window over its seasons and a season over its events (`catalog_windows`); an overview's maps and rounds over its map records; an Operator answer's rounds over its buys, maps and results, and its counts over the listed holders (below, section 15); a site read's rounds at one second of the round over the cells shown at it; a habit's all-maps count over the same habit on each map; the all-maps filter values and windows over the per-map ones. The writer settles each relation by hiding the smallest part still shown as well, and the leak scan reads the same relations from the stored answers. A hidden part counts 0, so a one-game remainder is repaired by hiding the part: the remainder then is its count and what was left, 2 or more. A relation that says only a team's own published count (`Relation.new_only`: no shown part subtracted anything) is not a finding, since hiding the parts cannot repair it and it tells no more than the count.

Added 2026-12-10: the same cell across windows. A player's maps, an agent's maps, a veto count, an overview or Operator count or a habit's n (the habit's x not: it is the window's own top comp) is subtracted in a season against its events, and in all against its seasons (`across_windows` in `export/privacy/relations.py`; the league's counts and spots are left out, their cell or agent changes with the window). A window that drops the cell (a player under 2 maps in one event, a veto over one series) counts 0, so the season minus the events could be one map; the writer hides the smallest event cell still shown, repeating until 0 or 2+ is left, and the scan fails what remains. The meta window is compared with all, each season and each event (the rest of a window must not differ by one on `x`). `dao/build_reads/units.py` `kept` (cached by the wrapper `services/rows.py` `kept`) counts a unit per season too, so an event without a year that spans two seasons never leaves a one-map slice (not present in the VAL data: every event is in one year). Added 2026-12-11: the same cell across maps. The players and Operator answers are also stored per map, and the maps of a window add up to the window (`across_slices` in `export/privacy/relations.py`, same cells and fields as across windows): a slice left alone when the all-maps cell minus the shown slices is one map or round is hidden, smallest first, and window and map relations are settled together (`settle_cells`, also used by the claim recount); the scan fails what remains. Not covered: spots, counters and head-to-head cuts by opponent (cell counts of 8+, not maps).

## 5. What repeats, and what is only history

The habits marked "repeats" come from tests on every kept map of the GRID data (January 2025 to September 2026): split a team's maps by date, check that the earlier half predicts the later one. `uv run val-scout evaluate` runs them (`evaluate/evaluation.py`, a fixed bootstrap seed) and writes [evaluation.md](evaluation.md) with each test's teams, maps, value and 95% interval; the export serves the same notes through `GET /api/reference`. A habit that repeats is shown as a tendency with its `x/n` and the league figure; history is shown as what they did, never as a forecast.

- Repeats (figures from evaluation.md, 2026-12-10): pace (rank correlation 0.59 on attack, 0.41 on defense), deaths traded within 5 s (0.38), rounds won after planting (0.45), attackers spread at the plant (0.22, interval just above 0), top comp on a map (33% of later maps vs 15% for the league's), the Operator bought per map and side (Brier skill +0.021), utility spots seen in 4+ maps and 80%+ of them (65% of later maps vs 50% for other teams on the same agent; spots under 40% return 4 points above other teams, 26% vs 21%), the first map ban within one event (51% vs 24% of later series, 17 teams), the light buy after a lost pistol (by event, Brier skill +0.021 [+0.014, +0.029], 289/1714 rounds, weak).
- History only: plant site, pistol rounds, utility follow-up per player and ability (Brier skill +0.000 held out by event), force buy (half or full) after a pistol loss, first-contact zone, the Operator setup in the first 20 s, Operator opening duels per player, the Operator on full buys, site after a lost round, comp against comp.

## 6. Default window: the meta window for comps and the veto

Accepted 2026-12-10. Comps and map bans follow the patch, so those answers read the team's latest patches, not its whole season.

- Test (scratch script, aggregates only): for each 2026 team-map, the team's earlier maps under each candidate window predicted its comp on the map (top 1, 1,266 team-maps) and, for 2025, its first map ban (175 series); Operator holds were scored by Brier. 95% series-bootstrap intervals against the season.
- The team's latest patches until 5 maps won on comps: 509/1266 against 424/1266 for the season (+6.7 points [+5.0, +8.5]), ahead of the event (+3.2) and the latest whole events until 5 maps (+4.7). First ban: +8.6 [+2.9, +15.0], level with the event (+9.1). All history lost.
- Operator holds: the season stayed best (patch windows 0.6 to 0.8 thousandths of Brier worse), so the Operator answers keep the season default.
- The filters list the meta window as `patches-<first>-<last>` with its maps, and as `meta`; no meta window under 5 maps.
- Players, veto, habits (whose comp figure drove the test; pistol and post-plant were not tested), matchup and sheet default to it; matchup and sheet fall back to the season when the opponent has no maps in the team's meta window. Overview, Operator, Operator timing, utility and spots keep the latest season.
- Privacy: a patch range cuts across events. Since 2026-12-11 the meta window is one of the block-aligned patch ranges of section 11 (the latest blocks until 5 maps), so it differs from every other window by 0 or 2+ maps in every unit and every player in a unit (section 4). It is a level of `dao/build_reads/units.py` `windows`, so the kept-unit rules and the leak scan cover it as they cover the others.

## 8. Data checks on every ingest

`val-scout ingest` counts these in the ingest report (`check:` rows, also in `ingest_report.json`), as the League of Legends app does.

- Veto against the maps played: `check:veto_<status>` per series with the maps of its valid games by `game_number` against the veto's picks and decider, game k against the k-th pick; an unplayed decider or a game missing from the data is no mismatch. On the 2025-26 feeds, 90 series have a veto and all 90 agree; 727 have none. Statuses: `agree`, `differ`, `games_only` (valid games, no veto). A series with a veto and no valid game is never read, so there is no `veto_only`.
- Sessions: `check:multi_session` counts series whose games span more than one `session` in `meta/games.csv`. Only `session_valid` games are read.
- Rolled-back games: a `series-!started-game` event drops the game's rounds, kills, plants and loadouts, and `check:rolled_back` counts it (`reverted:series-!started-game` counts the reversal events).
- Counts on the 2025-26 feeds: 2 multi-session series and 3 rolled-back games dropped.

## 9. The veto plan held out in time

Added 2026-12-11. `val-scout evaluate` forecasts every series with recorded veto steps from the two teams' earlier series only and scores the plan of `GET /api/teams/{team}/veto/plan` (`evaluate/veto_holdout.py`, the same `veto.summarise` and `veto.plan.compose` the app uses) against the maps banned, picked and left. Tables with x/n and 95% intervals over whole series: [evaluation.md](evaluation.md).

- Data: veto steps exist for 90 of 817 series, all from VCT Americas 2025 stages 1 and 2 and Masters Toronto (March to August 2025), 21 teams. Every team's all-history window is therefore also its season, and the two rows of the window table match. A team needs 2 earlier vetoed series for any answer; the plan names no map for 78 of 175 ban steps, 94 of 178 pick steps and 40 of 86 decider steps.
- Split: forward in time, no refit. The meta window is cut as of the series (the team's latest patches until 5 earlier kept maps), without the export's privacy widening, which does not change a forecast. One orientation per series: the team with the lower ID is the plan's team.
- Baseline: the league's most common first ban, pick or decider over all earlier series, skipping a map already named earlier in the order; the all-history window of the team is the second baseline.
- Result (2026-12-11, intervals in evaluation.md): first bans in the meta window (verdict `habit`) hit 47/96 steps against the league's 10/96, +38.5 points [+27.1, +49.5]. Against the team's all-history first bans on the same steps the meta window gains +10.3 points [+3.2, +17.5] (47/97 against 37/97): the meta window helps for bans. Picks (`history`) hit 24/84 against the league's 13/84, +13.1 points [+1.2, +25.3], but the meta window over all history is +3.6 points \[-2.5, +9.8\]: no difference shown. Deciders (`history`) hit 12/46 against 5/46, +15.2 points [+4.3, +28.3]; the meta window over all history is +10.9 points [0.0, +21.7], at the edge.
- What this does not settle: `habit` and `history` cannot be compared as verdict groups, because the meta window exists for nearly every team with a veto (1 `history` ban series in the scored data); the window table does it on the same steps instead. Each interval rests on 46 to 67 series; no interval is shown under 10 series. The recorded vetoes cover one season, so nothing here tests a change of season.
- Fixed 2026-12-11: the app used to read both teams' vetoes under one window key, and meta keys are per team (shared by 12 teams on `patches-11.00-11.00`, 4 on `patches-10.10-10.10`), so most pairs fell back to the season and lost the meta-window first ban. With no `window`, `veto/plan` now reads each team in its own default meta window (else its latest season), as this test does, and reports them as `team_window` and `opponent_window`; an explicit `window` still reads both in it. `val-scout evaluate` output is unchanged.
- Not done: a top-k or whole-set measure (a team bans 2 maps and picks 1 per series; the sets would repeat the first-ban result on fewer steps).

## Interval, multiple-claim and shrinkage checks (2026-12-11)

- Intervals: the repeat tests in `docs/evaluation.md` already carry a seeded 95% bootstrap interval that resamples whole teams (a team's maps are one cluster, wider than a series resample); nothing in the evaluation is a per-game hit rate, so no series bootstrap was added.
- Multiple claims: no endpoint states p-value verdicts. Verdicts are fixed rules on x/n (`habit`, `history`, `too_few`, the spot `habit` rule), so Benjamini-Hochberg has nothing to adjust here and was not added.
- Shrinkage: the repeat test shrinks a team's rate towards the league's with the habit's own k, the one it is served with (`SHRINK`, `shrink_of` in `core/rules.py`; `HABIT_STRENGTH` is gone: a habit's strength is the cutoffs applied to its evaluation note). The one ranking on raw small-n rates, the veto `after` rules, now ranks by the rate shrunk towards the team's overall share of the picked map; the shown x/n is unchanged.

## 10. Pipeline speed: same output, less waiting (2026-12-11)

Measured on the real data (817 series, 1,983 maps; the machine shared with other jobs, so wall times move with the load; CPU is the cgroup's user seconds). Every step below was checked by comparing the build database, the app database, `docs/evaluation.md` and the ingest report with the ones of the previous code (`same_db.py`: SAME; `cmp`: equal), so no `EXPORT_VERSION` bump.

- Ingest was parse-bound: most of a feed's time is `json.loads`, and most of the bytes belong to events the reader never keeps whose state is replaced by the next full state before anybody reads it. A line that names none of the kept events now waits as text in `StateTracker` (counted by its full and partial flags, only when the line is plain compact JSON; any other line is parsed) and is merged only if the state is read first. Partial states that arrive as parsed events wait the same way. Single-process CPU over every tenth series: 342 s to 193 s. The biggest feeds start first.
- The export was one process (99% CPU) while a machine of 12 cores waited. A map's features, counters and near casts need nothing from another map, so `export/pool.py` runs them in workers (`export/map_jobs.py`; a map's windows cut into runs of equal work), and the main process builds the team answers meanwhile. The leak scan runs in another process while the claims are counted. Results are put back in map order, so the rows are those of one process (`--workers 1`, tested equal).
- The repeat test of the spots is the same shape and runs per map the same way (`evaluate --workers`).
- The claim check read 14,000 stored answers one connection at a time (about 120 s); it reads the features it needs once.
- The spot search filtered the whole window for every team (own casts, every other team's rounds per agent); per-window indexes by team and by agent give the same counts (`TeamRounds` equals filtering the base, tested on random data).
- Left as is: the leak scan's walk over every answer and `no_single_games` (privacy code), the pydantic validation in the claim check, and the DuckDB writes.

## 11. Exact windows: season, tournament, patch range (2026-12-11)

Coaches pick the window by three fields: a season, a tournament (an event belongs to one season, so season plus tournament is the tournament) and a from-to range of patches. A season or a tournament combines with a range. The export precomputes every combination that is safe and has maps; `/filters` lists the rest as unavailable.

Keys (`core/windows.py`; old keys unchanged, the meta window is a patch range):

- `all`, `<season>`, `<event slug>` as before.
- `patches-<a>-<b>`: every map on patches `a` to `b` by version (`patches-11.04-11.09`, `patches-11.00-11.00` for one patch).
- `<season>~patches-<a>-<b>` and `<event slug>~patches-<a>-<b>`: the season's or the event's maps in that range.
- `~` is a URL unreserved character; the key is at most 60 characters (the longest in the data: 52). `a` and `b` are patches the team played in the window's own maps. `split_key` parses a key; `is_patch_window` is the test the veto verdict uses.

Which ranges are served (`core/ranges.py`, pure rows in, no database):

- One-game rule on ranges. Ranges nest in many ways, and two answers whose ranges differ by one patch differ by that patch's maps. The team's patches are cut into blocks in which every unit (team x map x event x season) and every player in a unit has 0 or 2+ maps (greedy from the oldest patch; a rest with one map joins the blocks before it). A range starts at the first patch of a block and ends at the last patch of a block. Any two served ranges, a range and all, a season or an event, then differ by whole blocks: 0 or 2+ in every unit and every player, and the kept rule (units of 2+ maps) drops nothing from a range. Units of one map in all are exempt, as they are never published.
- What is listed but not served: a range between two patches the team played with 2+ maps whose ends cut a block. `/filters` lists it as `unavailable` with its maps; a request for it is 404 `window_not_found`, like an unknown key. A range under 2 maps is not listed at all.
- Equal sets are one window: a range with the maps of `all`, of a season or an event, or of an earlier range is not a second key. A combined key's ends are patches the team played in that season or event; blocks are the team's, so a season or event with a range is the same unit-wise cut.
- The meta window is the latest blocks until 5 maps (the old rule widened by a patch per unit; the new one widens by blocks, so a team's meta can span a little more).
- Answers over ranges: the nested pairs are hidden-part remainder relations like season over events (`window_tree` and `nested` in `export/privacy/relations.py`: every patch-range window against all, each season and each event, and against every other range inside it). Cells are subsets of the units, so a cell can still differ by one inside a block: the writer hides the smallest part still shown and settles again until no total changed (`settle_cells`; a total is read when its relation is built, so it is rebuilt after a part is hidden). The leak scan reads the same relations from the stored answers, and `catalog_windows` counts of nested ranges follow the same rule.
- The block rule makes ranges publishable, it does not prove that no combination of three or more answers isolates a game: relations are pairs of nested windows (and the existing partitions all over seasons and a season over events). Two ranges that only overlap are not subtracted (their difference mixes two flanks with opposite signs).

Measured on the real data (2026-12-11, 3,966 team-maps, 160 teams, 12 cores, shared machine): 741 windows and 40,954 answers before; 936 windows and 50,535 answers after (188 bare ranges, 3 season ranges, 3 event ranges besides 122 meta windows, which are counted before and after). Export 221 s before, 272 s after, 310 s on a second run beside another export (1.2x to 1.4x; CPU time 141 s to 221 s, 1.6x; all under the 2x cap), app database 24.1 MB to 30.2 MB. 1,642 ranges are listed as unavailable. Without the block rule a team with P patches has P(P+1)/2 ranges (2,447 over all teams, 136 for the busiest) against 608 on blocks.

Cap and map slices. No cap on range length was needed: the export stayed under 1.4x because the blocks leave few windows, so `MAX_SPAN` in `core/ranges.py` is `None` (set it to cap the span in blocks; windows over it are then listed as unavailable). Map slices stay on for every window: the per-map answers (players, Operator, habits, spots, utility, timing, counters and the matchup per window) multiply by the new windows too, which is the part counted in that time, so no window has fewer answers than another. If the count grows (more teams, more patches), serve only the all-maps answers for ranges first.

What this does not do: a patch whose maps are too few to end a block stays unselectable as an end (it is listed with its maps under `unavailable` when the range has 2+ maps); the coach reads the count in the grey entry and moves one patch.

## 12. Weapons beside the Operator: the Odin layer (2026-12-11)

The Operator answers take a `weapon` (Operator, Outlaw, Marshal, Odin); each non-default weapon is its own stored feature rather than a new answer-key column, so keys, floor, remainders and the leak scan stay as they were and the only change is the feature set `OPERATOR_FEATURES`. Hand-off sources stay Operator-only.

Odin heat layer: skipped, not filtered. Over the meta window the Odin has 0 map cells with 8+ positions, and on Icebox 6 of 590 Odin positions are off the minimap, over `OFF_IMAGE_SHARE` (1%), so `services/maps.py` `require_inside` raised (the query is `dao/build_reads/positions.py` `off_image`). The guard is unchanged (it protects against a wrong map transform; dropping points per layer would hide that signal) and the layer is not read for Marshal and Odin (`operator_timing.LAYERED` holds the Operator and Outlaw). An empty layer is the same answer the data gives, without a failing guard. Stance windows are still counted for all four.

## 13. Last N maps windows (2026-12-11)

Keys `last-5`, `last-10`, `last-20` (`core/last.py`, kind `last`): the team's most recent N valid maps, ordered by the series' first start, then the series, then the map number. It counts maps, never days, and is not combined with a season, an event or a patch range.

- Same floor: the window's units (map x event x season) need 2+ maps in it (`kept`), so a map seen once in the last N is not published.
- Served only when the team has more than N maps (else it is `all`), 2+ kept maps remain, and the window differs by 0 or 2+ kept maps from every window it nests with (all, a season, an event, a patch range, a smaller last window). Otherwise `/filters` lists it under `unavailable` with kind `last` and `games` = N, and a request for it is 404 `window_not_found`.
- Team only: the opponent side takes no last-N key (`RequestPolicy.filters` with an opponent, hence the matchup, the veto plan and the sheet, answer 404 `window_not_found`).
- League figures (habits, the Operator's opening duels, the spots' league share) of a last-N answer are read in the latest season the team's newest map falls in (`rows.league_window`), minus the team's own maps there; other teams' last N maps are not the same stretch of games.
- The window is paired in the writer and the leak scan like a patch range (`RANGED` holds `last`): cells settle against all, seasons, events and every window inside it.

## 14. The opponent filter on the Operator, its timing and the utility map (2026-12-11)

`GET /api/teams/{team}/{operator, maps/operator, maps/utility}` take an optional `opponent`: the answer counts only the maps the team played against that team. The slice is counted in an inner window `<window>><opponent slug>` (`core/windows.py` `OPP`, kind `opponent`, built in `dao/build_reads/units.py` `_opponent_level` from `all`, each season and the meta window) so every service, the floor and the remainder rules run unchanged; the export stores it under the window with the opponent in the answer key (`answers.opponent`), and the leak scan reads it in its own window. Events, patch ranges and last-N windows are not sliced (404 `no_games_in_window`).

- Floor: the unit rule applies inside the slice, so a map counts only when the team met the opponent on it 2+ times in one event. Of 3,966 team-maps there are 296 such team x opponent x map x event units; that is why only 67 of 146 teams have any slice.
- Remainders: `window_tree` pairs a window with the slices of its opponents; a total minus the published slices must be 0 or 2+ in every cell, and the writer hides the smallest part still shown.
- Measured (2026-12-11, 12 cores shared, `--workers 4`): 93,581 to 101,687 answers (+8,106 slice answers: 1,129 per Operator weapon, 718 per timing weapon and for the utility map; 411 team x opponent x window slices, 67 teams), app database 41.7 MB to 43.0 MB, export 280 s to 353 s (1.26x). No cap was needed; the rows that would explode (opponent x every patch range x map) are the ones left out, the three base windows keep the extra work to one more level.
- Known limit (found by Junie, verified): the timing answers (`maps/operator`, and the utility map) are not settled across windows (`WINDOWED` leaves them out) and come from the map jobs after the writer's settlement, so a window and its slice can differ by one round in a timing rate. The same holds for a season against all; closing it needs stable time-window identities in `cells`.

## 15. Who holds the Operator, by agent and by player (2026-12-11, revised 2026-12-14)

`OperatorOut.by_agent` and `by_player` (Operator, Outlaw and Judge; per map slice and per opponent slice): the agents and the named players that held the weapon on 2+ kept maps of the window and in 8+ rounds (`HOLDER_LEAST`: on the 2026 data 4 in 10 holders had fewer). Each row is the whole page counted for the holder (`held`, `maps`, `hold` by side, `by_buy`, `won_with`, `won_without`, `opening_duels`); a holder under the floor is left out, not hidden.

The relations of an answer that lists holders (`_by_holder`, `_agents_vs_players` in `export/privacy/relations.py`): the team's rounds held, per side and per buy, rounds won with the weapon and the first duels (n and x), each over the same count of the listed holders, so the unlisted holders leave 0 or 2+ rounds of each; and the agents' held rounds over the players' and the other way, since both lists count the same rounds. The writer hides the smallest part still shown and, when a row's `held` is hidden, every other count of that row (`_hide_blocks`): `won_with.n` is the rounds it held. A short-lived change (2026-12-14, commit 92e4064) dropped the side and buy relations because the scan flagged cases the writer could not repair: a remainder that is the team's own count (every part hidden or 0). Those are no finding (`new_only`); the others are repaired by hiding, so the relations are checked again. Measured on the real export of the 2026 data (2026-12-14): the leak scan finds none, and 6,420 of 7,581 `/operator` answers carry at least one hidden rate, every cause counted (the one-game floor included). Across windows and map slices a holder row is a cell like any other (`agent` and `player` are identity fields). A holder whose `held` is hidden is not listed: `?agent=` and `?player=` answer 404 `no_games_in_window`. What a row hides still lets a reader who knows a player's agents (from `/players`) read an agent row against a player row when the player is the agent's only holder; the relation above keeps the two lists apart by 0 or 2+ rounds, not by identity.

## 16. Counter suggestions from strong habits (2026-12-11)

`GET /api/teams/{team}/counters` (`services/counters.py`, thresholds in `core/counters.py`) is composed at request time from the stored overview, Operator, veto and per-map spots answers of the window (the meta window when unset); no new raw data and no new stored answer. A rule fires only when its rate is not hidden, has the sample minimum (8 rounds, 4 series) and reaches its share:

| Rule | Habit | Share | Minimum |
| -- | -- | -- | -- |
| `operator_hold` | Operator held in a side's rounds | 40% (a lower share fired for 14 of 16 teams that hold one, so it did not tell teams apart; `evaluate` has no test for it) | 8 rounds |
| `operator_agent` | one agent's player held it, of the rounds held | 40% (was 50%) | 8 rounds |
| `spot` | one ability cast from one place, of the rounds on its agent (2+ maps, and 10 points above the league's share) | 60% | 8 rounds |
| `first_ban` | one map banned first | 50% | 4 series |

Each suggestion is the common row (`schemas/common.py` `Suggestion`: `subject`, `action`, `rate` x/n with its unit, `league`, `map`, `side`, `why` the rule that fired, `evidence`, `test`); the share each rule must reach is in `core/counters.py` and the route text; the list is strongest share first and may be empty. The league gap is there because a first run, without it, listed every Viper wall (cast in nearly every Viper round of every team): 739 suggestions over 60 teams, nearly all of that kind. There is no site data in the stored answers (a plant's site is not kept), so "a site they stack" is read through the spots; a site rule would need a new stored count. The shares are first choices, not tested against outcomes.

## 17. Filters that read as the coach expects (2026-12-12)

- Aliases. Equal sets are one window (section 11), so a key a coach can build from the pickers (a season or event with a range, a bare range) may name the maps of a window that exists under another key. `/filters` `windows[].also` lists, for each window, every other key with exactly its kept maps: the windows whose kept maps are equal, and the range keys that were not served because their maps equal it (`TeamRanges.aliases`, from `core/ranges.py` `plan`). `RequestPolicy.filters` resolves an alias to its window (`Catalog.canonical`, read from the stored filters answer), so every team route answers an alias key as its window and names the window in its `window` field. An alias of one team is not one of another.
- Patches by scope. `patches[]` entries carry `seasons` and `events`, the season and event window keys that hold the team's maps on that patch (on the map, when given), so a patch picker can follow the season picked.
- Opponents. `/filters` takes `window` (unset: the default window) and returns `opponents`, the teams with a stored Operator slice there (decisions section 14) with their maps, on the map when `map` is given. They are stored as filters rows with a window and no menu.
- Last-N diagnosis (2026-12-12, all 160 teams): a team with N maps or fewer has no last-N window (27, 57 and 99 teams for 5, 10 and 20). Of the rest, last-5: 99 served, 33 under the floor (fewer than 2 kept maps in the window: the last 5 maps are 5 different units), 1 remainder against `all`. Last-10: 94 served, 1 floor, 9 remainders (all 3, season 1, event 2, meta 2, and one more against a patch range). Last-20: 54 served, 7 remainders (all 3, season 1, event 2, a patch range 1). Relaxing the one-game rule between a last window and the windows it nests with was tried (the pair check off, exported to a scratch file): the leak scan fails with 42 findings, 20 of them `catalog_windows` one-game remainders (a published `games` count of a last window differs from the count of another published window by one map, so the pair reveals that map). A last-N page shows its own count in `/filters`, and the other window's count is on the same screen, so the cut is not one a last-N page never shows; it stays. The floor is the floor.

## 18. Which weapons the Operator page's switch is worth (2026-12-12)

Test (scratch script, aggregates only, build database of 2026-12-11): every weapon in the loadouts at the end of the buy phase, counted per team-round (a player of the team held it) over the kept maps of the `all` window (67,780 team-rounds, 3,301 team-maps, 146 teams), then the 2026 season (22,891 team-rounds, 67 teams) and the meta window (5,603 team-rounds, 11 teams). Four questions per weapon:

- Data on the page: team pages (teams with 8+ rounds held over 2+ maps, `MIN_CELL` and `MIN_GAMES`), team x map pages (the same over the kept team x map units with 2+ maps), players with 8+ rounds over 2+ maps.
- Signature: teams with 4+ maps whose own rate lies outside the league rate (95% Wilson interval), and the spread between the 10th and 90th team.
- Repeats: each team with 6+ maps split into its earlier and later half of maps; the rank correlation of the two halves across teams (and how many teams sit on the same side of the league rate in both halves; that count flatters rare weapons, where most teams sit below in both).
- Side: full-buy rounds held on attack against defense, to tell a hold from a spare-credit buy.

| Weapon | Held, all window | Team pages | Team x map pages | Players | Teams off the league rate | Halves, rank correlation (all / 2026 / meta) | Verdict |
| -- | -- | -- | -- | -- | -- | -- | -- |
| Operator | 9,606/67,780 (14.2%) | 122/146 | 419/758 | 198 | 83/132 | 0.55 / 0.38 / 0.64 | keep |
| Outlaw | 5,086/67,780 (7.5%) | 104/146 | 232/758 | 156 | 62/132 | 0.42 / 0.46 / 0.88 | keep |
| Odin | 2,076/67,780 (3.1%) | 53/146 | 77/758 | 58 | 90/132 | 0.56 / 0.39 / 0.67 | keep |
| Marshal | 1,212/67,780 (1.8%) | 53/146 | 26/758 | 44 | 46/132 | 0.51 / 0.40 / 0.32 | kept (owner's choice) |
| Judge | 3,052/67,780 (4.5%) | 84/146 | 130/758 | 122 | 64/132 | 0.51 / 0.39 / 0.16 | added |
| Vandal | 46,209/67,780 (68.2%) | 146/146 | 758/758 | 737 | 35/132 | 0.37 / 0.62 / 0.21 | not added |
| Phantom | 34,496/67,780 (50.9%) | 143/146 | 722/758 | 583 | 96/132 | 0.63 / 0.50 / 0.75 | not added |
| Shorty | 27,260/67,780 (40.2%) | 142/146 | 678/758 | 554 | 97/132 | 0.74 / 0.74 / 0.77 | not added |
| Sheriff | 22,137/67,780 (32.7%) | 146/146 | 738/758 | 681 | 55/132 | 0.56 / 0.64 / 0.68 | not added |
| Bucky | 2,257/67,780 (3.3%) | 80/146 | 90/758 | 88 | 59/132 | 0.53 / 0.47 / 0.75 | not added |
| Guardian | 10,659/67,780 (15.7%) | 137/146 | 525/758 | 446 | 55/132 | 0.56 / 0.72 / - | not added |
| Ghost | 13,763/67,780 (20.3%) | 137/146 | 616/758 | 595 | 24/132 | 0.29 / 0.09 / - | not added |
| Bulldog | 7,602/67,780 (11.2%) | 125/146 | 382/758 | 354 | 55/132 | 0.52 / 0.43 / - | not added |
| Stinger | 5,593/67,780 (8.3%) | 108/146 | 264/758 | 288 | 62/132 | 0.60 / 0.53 / - | not added |
| Spectre | 3,301/67,780 (4.9%) | 99/146 | 137/758 | 168 | 55/132 | 0.48 / 0.46 / - | not added |
| Bandit | 2,637/67,780 (3.9%) | 60/146 | 142/758 | 135 | 108/132 | 0.75 / 0.40 / - | not added |
| Frenzy | 1,371/67,780 (2.0%) | 60/146 | 27/758 | 50 | 59/132 | 0.54 / 0.34 / - | not added |
| Ares | 145/67,780 (0.2%) | 6/146 | 1/758 | 4 | 15/132 | 0.38 / 0.28 / - | not added |

- Operator, Outlaw: the most data and a clear team signature that repeats; the Operator is the page. Keep.
- Odin: few teams run it (the 10th team holds it in 0% of rounds, the 90th in 8.5%), 90/132 teams differ from the league, and it repeats; a defensive set-up (full buys held 1,477/21,224 on defense, 550/23,169 on attack). Keep: rare, but when a team has it, it is the scouting fact.
- Marshal: an eco weapon (held on 256/44,393 full-buy team-rounds, against 1,212 in all), 26/758 team x map pages (9/307 in 2026, 5/63 in the meta window), and after the Vandal the most uniform of the ten in the table (46/132 teams off the league). A map page almost never has it. The data alone says drop; the owner keeps it (decision below).
- Judge: a close-hold weapon (full buys 1,303/21,224 on defense, 715/23,169 on attack), more data than the Marshal and the Odin on every count (84/146 team pages, 130/758 team x map pages, 122 players), about as much of a team signature and as repeatable as the Outlaw over all and 2026. Added. The meta window is too short to say (11 teams, 3/11 off the league).
- Vandal: the default rifle, 41,600/44,393 full buys, 35/132 teams off the league; nothing to scout. Phantom: a stable team preference (96/132, 0.63), but it is the other half of the same rifle choice and says nothing about where a team holds; better as one line in the overview than as a page.
- Shorty: the most repeatable habit of all (0.74 in every window), yet held as much on attack (13,734/23,169 full buys) as on defense (12,326/21,224): a spare-credit sidearm bought with a rifle, not a close hold. Sheriff (9,030/44,393 full buys) and Bucky (526/44,393) are mostly eco buys. Not added; Shorty and Sheriff are also sidearms carried with a primary, which the one weapon per player in `loadouts.sniper` cannot hold.
- The eight more rows (same method and build database, measured after the first ten; meta window not split, too few teams) ask whether any other gun gives a team position or habit signal like the Outlaw or the Judge. None does: none leans to defense on full buys the way the Operator (7,633/21,224 on defense, 1,785/23,169 on attack), the Odin and the Judge do, so none marks where a team holds.
- Guardian: a rifle choice beside the Vandal and Phantom (full buys 2,866/21,224 on defense, 3,104/23,169 on attack), repeatable in 2026 (0.72) but a buy preference, not a hold; at most an overview line.
- Ghost: the pistol-round default, the most uniform gun measured (24/132 teams off the league, 0.29 / 0.09); nothing to scout.
- Bulldog: a cheap rifle that leans to attack (1,954/23,169 full buys on attack, 1,624/21,224 on defense); economy, not position.
- Stinger: an eco and force-buy SMG (1,383/44,393 full buys; 614/21,224 on defense, 769/23,169 on attack); a team economy habit that repeats (0.60 / 0.53), already read through the economy table, not a hold.
- Spectre: as many full buys on each side (722/21,224 on defense, 689/23,169 on attack); thin on map pages (137/758). No signal.
- Bandit: 108/132 teams off the league and 0.75 over all only because it first appears on 2026-02-03 (teams with 2025 maps alone never hold it); in 2026 31/62 off and 0.40. An eco sidearm (822/44,393 full buys). No signal.
- Frenzy: an eco sidearm (354/44,393 full buys), 27/758 map pages. Ares: 145 rounds, 1/758 map pages. Neither.

Decision (2026-12-12, the owner): the Judge is added as a fifth weapon and the Marshal is kept, so the switch is Operator, Outlaw, Marshal, Odin, Judge. `Weapon.judge` joins the enum, `ingest/metrics.py` `SNIPERS` takes `judge`, so the `sniper` column and `sniper_positions` cover it after a new ingest, and `EXPORT_VERSION` is bumped. The frontend needs its option.

## 19. The site read (2026-12-14)

What it says: by a window end, the area most alive attackers are nearest to (a site or a spawn, 3 or more of them, else `mixed`) and the site then planted, per team and the league. The question is "by 40 s, if 3 are on the North site, how often is it North".

- Positions: the ingest takes the alive attackers once at the end of each `TIME_WINDOWS` window (20, 40, 60, 100 s after the buy phase), from the first state line at or after that time. A per-second table (11.6M rows in the research archive) is not needed: the read uses the window ends only (611,335 rows, 4 samples a round). Ingest of all 817 series with 8 workers took 435 s.

- Look-ahead: a position counts only if its time is before the team's plant (strictly); a round without a plant has no site and is not counted. So the late windows hold only rounds planted late.

- Areas: callouts of `core/callouts.py`, the nearest at any distance. Within 3 cells only (`near`) the league read names the plant site 48% of the time, the nearest at any distance 64%; 2 attackers instead of 3 reads 67% but is not "3 on North".

- Sites for the plant: the nearest site callout to the plant's cell.

- Held out by event (`evaluate/site_holdout.py`): the league read beats the map's plain split (+0.250 [+0.234, +0.267]); the team's own earlier cell split adds nothing over it (-0.003 [-0.006, +0.001]), so `evidence` is `history` and the league beside the team is the read to lean on. The research archive's per-team readability (q 0.083) agrees.

- Privacy (revised 2026-12-14): a cell of fewer than 8 rounds (`MIN_CELL`) is not listed, since a cell of one round names the site planted in that round (the measured export had 15,037 of 63,441 team cells at one round); what the shown cells leave of a second's rounds, and of a cell across windows, is 0 or 2+ (the site read is in `WINDOWED`, with `by_s`, `area` and `site` as identity fields), and a cell with a hidden count hides its hits too. The scan fails a shown cell under 8 rounds (`thin_cell`). The league's cells follow the same rules.

- The league of a Last N window is the league of the season its maps fall in (`rows.league_window`), as in the Operator and the habits, since other teams' last N maps are not the same stretch of games.

- `evidence` is the marker of the held-out test in the evaluation (`Evaluation.site_read`), not a constant.

- Memory (measured on the real export with `--workers 2` under a 5 GB cap): the ingest took 991 s with 2 workers, its largest process 3.6 GB; the export took 315 s with the leak scan clean (largest process 3.8 GB). To fit, DuckDB's own memory is capped at 1 GB per build or app connection (`connect(limit=)`), the checks run in 8 shares (`claims.shares`) in `workers - 1` processes, the claim check keeps its answers packed and reads only its teams' matchups, and the export frees its answer rows once they are written.

- Real export: 5,270 `site_read` answers, none suppressed.
