# Decisions

How the backend runs: [backend-guide.md](backend-guide.md).

## 1. DuckDB storage, one data path

Accepted 2026-12-09. Replaces the Parquet and Polars tables with a local mode and a hosted mode.

The first backend read Parquet tables through Polars and had two read paths: a local mode over the full tables and a hosted mode over the exported app database. Two paths meant two sets of routes to keep equal, and Polars stayed in the deployed bundle (the main dependencies measured about 181 MB).

- Ingest writes the build database `.cache/build.duckdb` (SQLAlchemy Core, tables in `dao/build_schema.py`). It holds licensed detail and never leaves the machine.
- `val-scout export` reads it through the services and writes the app database `backend/data/app.duckdb`: results only, no GRID rows or IDs (section 2), then the leak scan fails the export on any finding.
- The API reads only the app database (`dao/catalog.py`, `dao/answers.py`, `dao/counters.py`). There is no local mode and no hosted mode: `serve` runs the same app locally and in the Railway image, and `serve` refuses to start without the app database.
- One endpoint per feature, values and codes only (no prose from the API).
- No polars, numpy, pandas or pyarrow anywhere: ingest and export use plain rows and DuckDB SQL (`jobs.py`, loaded by `cli.py` only when one of them runs). The API import never touches a dataframe library (`tests/unit/test_slim_import.py`).

Options, measured 2026-12-09 (Linux, Python 3.14), installed runtime dependencies of the API:

| Option | Runtime dependencies | Verdict |
| -- | -- | -- |
| Polars over Parquet | 175 MB | rejected: the largest wheel, and a second query language |
| DuckDB with SQLAlchemy Core | 66 MB for DuckDB, 97 MB in all | chosen |
| Standard library only (`json`, `gzip`) | 0 MB | rejected: smallest, but every filter and sum is hand-written Python over files |

Bundle, measured 2026-12-13: runtime dependencies from `uv export --no-dev --package val-scout --no-emit-project` (no dev group) 122 MB (uvicorn with its standard extras is a runtime dependency), `val_scout` source 0.2 MB, `app.duckdb` 64 MiB (answers packed per row, section 3), about 186 MB; the Railway image (API and React app, no data), measured with a local `docker build`, is 460 MB, and the server uses 160 MiB of memory after start.

- Deploys are manual; no workflow deploys or calls Railway. The image holds no data. CI has no GRID data, so after `export` the app database goes from this machine to the service's volume with the manual script `deploy/railway-data.sh <service>`.
- The app database is replaced by an upload to the volume and a restart (`deploy/railway-data.sh`). A running server keeps the file it opened until it restarts.
- Windows, filters and teams are checked once against the catalog in the app database (`api/policy.py`), so an unknown value is a 404 or 422 code, not an empty answer.

Hosting is Railway: a Docker image without data, `app.duckdb` on a Railway volume at `/data`. The size limit is the volume and the RAM of the service, not a bundle limit. Move the data to remote storage only when it outgrows the volume, or when coaches need a data refresh without a redeploy.

## 2. Data rules and leak scan

The GRID licence (`LICENSE.md` in the data repo) forbids redistributing the Data or anything that "still contains or allows reconstruction" of it (section 3(a)); it allows results, statistics, charts and other outputs to be shown, including in demos (section 4(b)). The organizer answers (`research/shared/2026-12-11-forum-notes.md`) agree. So the app may show match history, replays of a game's picks, bans and rounds, and counts over a single match, as results. What stays forbidden: committing, uploading or republishing GRID files, raw event streams, per-event tables or per-round native positions, and serving GRID IDs or UUIDs. Per-game summaries (a map's result, score, veto and round counts as one history row) are allowed outputs (licence section 4(b); the organizers: single-match counts in any form). The size limit is the app database (decision 1), not an export time budget (the old 2x cap is dropped); the API rate limit is 1200 requests a minute per client so automated crawlers do not hit 429, with the body, client and cache limits unchanged. The values live in `core/floor.py` and the leak scan is `export/leak/`.

Dropped on 2026-12-14, because they hid data and had no statistical reason: the one-game rule on rates and groups (`one_game`, `keep_group`, `MIN_GAMES`), the unit rule (2+ maps per team, map and event unit, and the players named only with 2 maps), every remainder relation (`export/privacy/`, `export/leak/remainders.py`, the filters settle), the map cell floor for utility casts and the Operator layer, the one-series veto and record markers, the hidden-rate machinery (`suppressed` table, `series_hidden`, `below_privacy_floor`, `AnswerKey.slice_window`), the held-back last-N windows (a last-N window is served for every team with more than N maps), and the leak scan's date and per-game-list checks. `Rate.hidden` stays in the schema and is always false, so the client does not change.

Kept, because they are statistical or protect the licence:

1. **Thin marks.** Every rate is `x/n` with its unit and the thin flag (n < 8). A thin rate is shown, with the mark.
1. **Own statistical floors.** Counters need 8 rounds and near casts 8 casts (`core/counters.MIN_ROUNDS`, `export/near.NEAR_MIN_CASTS`), the usual-pick and decider rules need 2 series, the meta window needs 5 maps, a spot habit 4 maps (`HABIT_GAMES`), a spot centre 3 distinct rounds of casts. A figure under them is noise, not a secret.
1. **Map cells.** Positions become 500 cm cells, snapped to the cell centre; the layer grid is 20 per side and sits on the catalog minimap of the map (`core/minimaps.py`, the only catalog part kept). A stray position off the image has no cell and is dropped.
1. **Range planner.** `core/ranges.py` still cuts the team's patches into blocks of `MIN_RANGE_MAPS` (2) maps. It no longer protects anyone; it bounds the number of served ranges and so the export size.
1. **No identifiers.** No GRID IDs or UUIDs. Teams are slugs, players public handles.
1. **No raw event data.** No game, series, round or time columns.

The leak scan is the last step of `export` and runs in the tests. It fails on a forbidden column or JSON key (`game_id`, `series_id`, `player_id`, `team_id`, `round`, `t`, `evidence`, `file`, `session`; `evidence` is allowed only in a served response, since `/counters` serves `Suggestion.evidence`), a GRID ID, UUID or long number that is not a season or a known handle, a map grid finer than 20 or a coordinate that is not a cell centre, a counter or near count under 8 (`MIN_ROUNDS`, `NEAR_MIN_CASTS`), an outline or label cell under `OUTLINE_MIN`, and a veto answer with a key other than the shares. An e2e test serves the app database, calls every documented route and runs the same JSON checks on each answer.

## 3. App database shape: answers, manifest, version

Accepted 2026-12-09. Written the same way in the League of Legends app.

- One `answers` table keyed by `ANSWER_KEY = (feature, team, window, opponent, map)`, `""` where a part does not apply. The filters (per team and map) and the league-wide reference (empty key) are answers rows too; `AnswerKey` (`dao/answers.py`, fields in that order) builds every key and refuses a part it does not know; `AnswerDao.get(feature, **key)` and `AnswerDao.read(key)` (the 404s) go through it.
- `catalog_windows` holds each team's kept maps per window (`team`, `window`, `games`); the request policy reads it, not an answer.
- Health comes from the `manifest` table (`version`, `data_cut`, `maps`, `teams`), not from an answer row.
- `core/rules.py` holds `EXPORT_VERSION`, bumped when an exported table or answer changes. `Catalog` compares it with the manifest on the first read and raises a `RuntimeError` naming `val-scout export`; `serve` runs that read before it starts and exits 1, so a stale file is never served silently.
- Each answer is stored as one zstd frame (`Packed` in `dao/app_schema.py`); the other columns keep DuckDB's default compression. Changed 2026-12-13 from DuckDB's zstd on every column, which compresses a vector of rows together: one lookup decompressed thousands of answers. Measured on the full export: 5.3 ms a lookup and 46 ms for the 24 answers of a sheet, against 1.1 ms and 1.7 ms packed; the API's slowest answers (sheet, counters) went from 235 ms to 87 ms. The file grew from 40 MB to 64 MB; unpacked it would be 424 MB. The rows are written in primary key order.
- Nothing stored for a valid key is a 404 `no_games_in_window` (an absent resource), or `not_recorded` when the team's overview is stored for the same key (it has games, the data never recorded the feature: GRID records map vetoes for only 90 of 817 series, so 129 of 146 teams have no veto); 422 stays for contradictory input and values over their length limit.
- The app database path is anchored to the settings file (`backend/data/app.duckdb` from any directory and in the image).

## 4. One-game rule and remainders (dropped)

Accepted 2026-12-09, dropped 2026-12-14. The rule hid any `Rate` with n = 1 and required every total minus its published parts to be 0 or 2+ (window, map, opponent and range relations, settled by the writer and re-read by the leak scan). Its only reason was to keep one game from being reconstructed by subtraction. The licence allows results over a single match (section 4(b)) and the organizers confirmed it, so it hid data a coach wants (a team's one game on a map, its last 5 maps) for no gain. The code is deleted: `export/privacy/`, `export/leak/remainders.py`, `kept_rows.kept_players`, the filters settle, the `suppressed` table. Measured on the real data (2026-12-14, `--workers 1`, one process): before, 116,173 answers, 146 teams, 724 player names, 122,979 hidden rates, 9 `suppressed` rows, app database 67.1 MB, export 513 s, peak 5.01 GiB. After, 269,682 answers, 160 teams, 814 player names, no hidden rates, no `suppressed` table, app database 157.6 MB, export 799 s, peak 7.83 GiB (cgroup peak, page cache included). The export now needs a memory cap of 8 GB: the unfiltered cast cells and layers are over twice the answers, so the run caches are cleared after each map job (`dao/build_pool.py`) and the cast cells are read one map at a time. The size limit for the app database is the Railway volume and the service RAM (section 1); 157.6 MB leaves room. Rerun after the worker processes also clear their run caches (2026-12-14): `--workers 1` at `MemoryMax=8G` took 802 s, peak 7.9 GB plus 0.6 GB swap, leak scan clean, the same 157.6 MB database; `--workers 2` was killed by the 8 GB cap at the write step. Run the export with `--workers 1` and an 8 GB cap, alone on the machine.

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
- A patch range cuts across events. Since 2026-12-11 the meta window is one of the block-aligned patch ranges of section 11 (the latest blocks until 5 maps). It is a level of `dao/build_reads/units.py` `windows`, so the leak scan covers it as it covers the others.

## 8. Data checks on every ingest

`val-scout ingest` counts these in the ingest report (`check:` rows, also in `ingest_report.json`), as the League of Legends app does.

- Veto against the maps played: `check:veto_<status>` per series with the maps of its valid games by `game_number` against the veto's picks and decider, game k against the k-th pick; an unplayed decider or a game missing from the data is no mismatch. On the 2025-26 feeds, 90 series have a veto and all 90 agree; 727 have none. Statuses: `agree`, `differ`, `games_only` (valid games, no veto). A series with a veto and no valid game is never read, so there is no `veto_only`.
- Sessions: `check:multi_session` counts series whose games span more than one `session` in `meta/games.csv`. Only `session_valid` games are read.
- Rolled-back games: a `series-!started-game` event drops the game's rounds, kills, plants and loadouts, and `check:rolled_back` counts it (`reverted:series-!started-game` counts the reversal events).
- Counts on the 2025-26 feeds: 2 multi-session series and 3 rolled-back games dropped.

## 9. The veto plan held out in time

Added 2026-12-11. `val-scout evaluate` forecasts every series with recorded veto steps from the two teams' earlier series only and scores the plan of `GET /api/teams/{team}/veto/plan` (`evaluate/veto_holdout.py`, the same `veto.summarise` and `veto.plan.compose` the app uses) against the maps banned, picked and left. Tables with x/n and 95% intervals over whole series: [evaluation.md](evaluation.md).

- Data: veto steps exist for 90 of 817 series, all from VCT Americas 2025 stages 1 and 2 and Masters Toronto (March to August 2025), 21 teams. Every team's all-history window is therefore also its season, and the two rows of the window table match. A team needs 2 earlier vetoed series for any answer; the plan names no map for 78 of 175 ban steps, 94 of 178 pick steps and 40 of 86 decider steps.
- Split: forward in time, no refit. The meta window is cut as of the series (the team's latest patches until 5 earlier kept maps), without the export's block widening, which does not change a forecast. One orientation per series: the team with the lower ID is the plan's team.
- Baseline: the league's most common first ban, pick or decider over all earlier series, skipping a map already named earlier in the order; the all-history window of the team is the second baseline.
- Result (2026-12-11, intervals in evaluation.md): first bans in the meta window (verdict `habit`) hit 47/96 steps against the league's 10/96, +38.5 points [+27.1, +49.5]. Against the team's all-history first bans on the same steps the meta window gains +10.3 points [+3.2, +17.5] (47/97 against 37/97): the meta window helps for bans. Picks (`history`) hit 24/84 against the league's 13/84, +13.1 points [+1.2, +25.3], but the meta window over all history is +3.6 points \[-2.5, +9.8\]: no difference shown. Deciders (`history`) hit 12/46 against 5/46, +15.2 points [+4.3, +28.3]; the meta window over all history is +10.9 points [0.0, +21.7], at the edge.
- What this does not decide: `habit` and `history` cannot be compared as verdict groups, because the meta window exists for nearly every team with a veto (1 `history` ban series in the scored data); the window table does it on the same steps instead. Each interval rests on 46 to 67 series; no interval is shown under 10 series. The recorded vetoes cover one season, so nothing here tests a change of season.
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
- Left as is: the leak scan's walk over every answer, the pydantic validation in the claim check, and the DuckDB writes.

## 11. Exact windows: season, tournament, patch range (2026-12-11)

Coaches pick the window by three fields: a season, a tournament (an event belongs to one season, so season plus tournament is the tournament) and a from-to range of patches. A season or a tournament combines with a range. The export precomputes every combination that is safe and has maps; `/filters` lists the rest as unavailable.

Keys (`core/windows.py`; old keys unchanged, the meta window is a patch range):

- `all`, `<season>`, `<event slug>` as before.
- `patches-<a>-<b>`: every map on patches `a` to `b` by version (`patches-11.04-11.09`, `patches-11.00-11.00` for one patch).
- `<season>~patches-<a>-<b>` and `<event slug>~patches-<a>-<b>`: the season's or the event's maps in that range.
- `~` is a URL unreserved character; the key is at most 60 characters (the longest in the data: 52). `a` and `b` are patches the team played in the window's own maps. `split_key` parses a key; `is_patch_window` is the test the veto verdict uses.

Which ranges are served (`core/ranges.py`, pure rows in, no database):

- Ranges are planned in blocks (`core/ranges.py`). Since 2026-12-14 the blocks no longer protect a single game (the one-game rule is dropped, section 4); the planner stays only to bound the number of served ranges and the export size. The team's patches are cut into blocks of at least 2 maps (greedy from the oldest patch; a rest with one map joins the blocks before it). A range starts at the first patch of a block and ends at the last patch of a block.
- What is listed but not served: a range between two patches the team played with `MIN_RANGE_MAPS`+ maps whose ends cut a block. `/filters` lists it as `unavailable` with its maps; a request for it is 404 `window_not_found`, like an unknown key. A range under 2 maps is not listed at all.
- Equal sets are one window: a range with the maps of `all`, of a season or an event, or of an earlier range is not a second key. A combined key's ends are patches the team played in that season or event; blocks are the team's, so a season or event with a range is the same unit-wise cut.
- The meta window is the latest blocks until 5 maps (the old rule widened by a patch per unit; the new one widens by blocks, so a team's meta can span a little more).
- Answers over ranges: no remainder relations since 2026-12-14; each range is stored like any other window.
- Combinations of answers are not a concern any more: a single game's counts are results (section 2).

Measured on the real data (2026-12-11, 3,966 team-maps, 160 teams, 12 cores, shared machine): 741 windows and 40,954 answers before; 936 windows and 50,535 answers after (188 bare ranges, 3 season ranges, 3 event ranges besides 122 meta windows, which are counted before and after). Export 221 s before, 272 s after, 310 s on a second run beside another export (1.2x to 1.4x; CPU time 141 s to 221 s, 1.6x), app database 24.1 MB to 30.2 MB. 1,642 ranges are listed as unavailable. Without the block rule a team with P patches has P(P+1)/2 ranges (2,447 over all teams, 136 for the busiest) against 608 on blocks.

Cap and map slices. No cap on range length was needed: the export stayed under 1.4x because the blocks leave few windows, so `MAX_SPAN` in `core/ranges.py` is `None` (set it to cap the span in blocks; windows over it are then listed as unavailable). Map slices stay on for every window: the per-map answers (players, Operator, habits, spots, utility, timing, counters and the matchup per window) multiply by the new windows too, which is the part counted in that time, so no window has fewer answers than another. If the count grows (more teams, more patches), serve only the all-maps answers for ranges first.

What this does not do: a patch whose maps are too few to end a block stays unselectable as an end (it is listed with its maps under `unavailable` when the range has `MIN_RANGE_MAPS`+ maps); the coach reads the count in the grey entry and moves one patch.

## 12. Weapons beside the Operator: the Odin layer (2026-12-11)

The Operator answers take a `weapon` (Operator, Outlaw, Marshal, Odin); each non-default weapon is its own stored feature rather than a new answer-key column, so keys and the leak scan stay as they were and the only change is the feature set `OPERATOR_FEATURES`. Hand-off sources stay Operator-only.

Odin heat layer: skipped, not filtered. Over the meta window the Odin has 0 map cells with 8+ positions, and on Icebox 6 of 590 Odin positions are off the minimap, over `OFF_IMAGE_SHARE` (1%), so `services/maps.py` `require_inside` raised (the query is `dao/build_reads/positions.py` `off_image`). The guard is unchanged (it protects against a wrong map transform; dropping points per layer would hide that signal) and the layer is not read for Marshal and Odin (`operator_timing.LAYERED` holds the Operator and Outlaw). An empty layer is the same answer the data gives, without a failing guard. Stance windows are still counted for all four.

## 13. Last N maps windows (2026-12-11)

Keys `last-5`, `last-10`, `last-20` (`core/last.py`, kind `last`): the team's most recent N valid maps, ordered by the series' first start, then the series, then the map number. It counts maps, never days, and is not combined with a season, an event or a patch range.

- No unit floor: a map seen once in the last N is published like any other.
- Served for every team with more than N maps (else it is `all`). Since 2026-12-14 no pair check holds a last window back, and `unavailable` no longer lists last-N windows.
- Opponent routes take a last-N key (decided 2026-12-16): `last` is in `OPPONENT_BASES`, so the slice `<last-N>>opponent` is stored for each opponent the team met inside its last N maps, and a pair is served when both teams have that Last N window (else 404 `window_not_found`). A 5-map slice is thin (under 8), as any count. The matchup, the veto plan and the sheet use the same pair rule.
- League figures (habits, the Operator's opening duels, the spots' league share) of a last-N answer are read in the latest season the team's newest map falls in (`rows.league_window`), minus the team's own maps there; other teams' last N maps are not the same stretch of games.
- A last-N window is stored like any other window; nothing is settled against other windows.

## 14. The opponent filter on the Operator, its timing and the utility map (2026-12-11)

`GET /api/teams/{team}/{operator, maps/operator, maps/utility}` take an optional `opponent`: the answer counts only the maps the team played against that team. The slice is counted in an inner window `<window>><opponent slug>` (`core/windows.py` `OPP`, kind `opponent`, built in `dao/build_reads/units.py` `_opponent_level` from `all`, each season and the meta window) so every service and the floor run unchanged; the export stores it under the window with the opponent in the answer key (`answers.opponent`), and the leak scan reads it in its own window. Events, patch ranges and last-N windows are not sliced (404 `no_games_in_window`).

- No unit floor inside the slice since 2026-12-14: a map counts when the team met the opponent on it at all.
- No remainder relations since 2026-12-14.
- Measured (2026-12-11, 12 cores shared, `--workers 4`): 93,581 to 101,687 answers (+8,106 slice answers: 1,129 per Operator weapon, 718 per timing weapon and for the utility map; 411 team x opponent x window slices, 67 teams), app database 41.7 MB to 43.0 MB, export 280 s to 353 s (1.26x). No cap was needed; the rows that would explode (opponent x every patch range x map) are the ones left out, the three base windows keep the extra work to one more level.
- Since 2026-12-14 no answer is settled across windows, so a window and its slice are counted independently from the same maps.

## 15. Who holds the Operator, by agent and by player (2026-12-11, revised 2026-12-14)

`OperatorOut.by_agent` and `by_player` (Operator, Outlaw and Judge; per map slice and per opponent slice): the agents and the named players that held the weapon in the window. Each row is the whole page counted for the holder (`held`, `maps`, `hold` by side, `by_buy`, `won_with`, `won_without`, `opening_duels`); a holder under 8 rounds is served with the thin mark (decided 2026-12-15 with the rule drop; `HOLDER_LEAST` removed).

## 16. Counter suggestions from strong habits (2026-12-11)

`GET /api/teams/{team}/counters` (`services/counters.py`, thresholds in `core/counters.py`) is composed at request time from the stored overview, Operator, veto and per-map spots answers of the window (the meta window when unset); no new raw data and no new stored answer. A rule fires only when its rate has the sample minimum (8 rounds, 4 series) and reaches its share:

| Rule | Habit | Share | Minimum |
| -- | -- | -- | -- |
| `operator_hold` | Operator held in a side's rounds | 30% (`FLAG_SHARE`; 40% when this section was written, because a lower share then fired for 14 of 16 teams that hold one; 30% since the shared flag shape, one threshold for every flag, with the held-out test `flag_operator_hold`) | 8 rounds |
| `operator_agent` | one agent's player held it, of the rounds held | 30% (`FLAG_SHARE`; 40% when written, 50% before; held-out test `flag_operator_agent`) | 8 rounds |
| `spot` | one ability cast from one place, of the rounds on its agent (10 points above the league's share) | 60% | 8 rounds |
| `first_ban` | one map banned first | 50% | 4 series |

Each flag is a `Flag` row (`schemas/counters.py`: `subject`, `rate` x/n with its unit, `league`, `threshold`, `map`, `side`, `why` the rule that fired, `evidence`, `test`; the route is `/flags`, and `/counters` repeats the flags with the spot counters). The Operator flags take their `evidence` and `test` from the stored `reference` answer (`flag_operator_hold`, `flag_operator_agent`); `spot` and `first_ban` are fixed `history` in `core/counters.py` `Claims`, not read from `evaluate`; the share each rule must reach is in `core/counters.py` and the route text; the list is strongest share first and may be empty. The league gap is there because a first run, without it, listed every Viper wall (cast in nearly every Viper round of every team): 739 suggestions over 60 teams, nearly all of that kind. There is no site data in the stored answers (a plant's site is not kept), so "a site they stack" is read through the spots; a site rule would need a new stored count. The `spot` and `first_ban` shares are first choices, not tested against outcomes.

## 17. Filters that read as the coach expects (2026-12-12)

- Aliases. Equal sets are one window (section 11), so a key a coach can build from the pickers (a season or event with a range, a bare range) may name the maps of a window that exists under another key. `/filters` `windows[].also` lists, for each window, every other key with exactly its kept maps: the windows whose kept maps are equal, and the range keys that were not served because their maps equal it (`TeamRanges.aliases`, from `core/ranges.py` `plan`). `RequestPolicy.filters` resolves an alias to its window (`Catalog.canonical`, read from the stored filters answer), so every team route answers an alias key as its window and names the window in its `window` field. An alias of one team is not one of another.
- Patches by scope. `patches[]` entries carry `seasons` and `events`, the season and event window keys that hold the team's maps on that patch (on the map, when given), so a patch picker can follow the season picked.
- Opponents. `/filters` takes `window` (unset: the default window) and returns `opponents`, the teams with a stored Operator slice there (decisions section 14) with their maps, on the map when `map` is given. They are stored as filters rows with a window and no menu.
- Last-N diagnosis (2026-12-12, all 160 teams; before the one-game rule was dropped): a team with N maps or fewer has no last-N window (27, 57 and 99 teams for 5, 10 and 20). The remaining teams were held back by the floor or the pair check in part (last-5: 99 served of 132; last-10: 94 of 103; last-20: 54 of 61); since 2026-12-14 all of them are served.

## 18. Which weapons the Operator page's switch is worth (2026-12-12)

Test (scratch script, aggregates only, build database of 2026-12-11): every weapon in the loadouts at the end of the buy phase, counted per team-round (a player of the team held it) over the kept maps of the `all` window (67,780 team-rounds, 3,301 team-maps, 146 teams), then the 2026 season (22,891 team-rounds, 67 teams) and the meta window (5,603 team-rounds, 11 teams). Four questions per weapon:

- Data on the page: team pages (teams with 8+ rounds held), team x map pages (the same over the team x map units), players with 8+ rounds held.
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

- Privacy (revised 2026-12-14): the cell floor (`MIN_CELL`), the cell remainders across windows and the `thin_cell` scan rule were dropped; a one-round cell is served with the thin mark, and the league's cells follow the same rule.

- The league of a Last N window is the league of the season its maps fall in (`rows.league_window`), as in the Operator and the habits, since other teams' last N maps are not the same stretch of games.

- `evidence` is the marker of the held-out test in the evaluation (`Evaluation.site_read`), not a constant.

- Memory (measured on the real export with `--workers 2` under a 5 GB cap): the ingest took 991 s with 2 workers, its largest process 3.6 GB; the export took 315 s with the leak scan clean (largest process 3.8 GB). To fit, DuckDB's own memory is capped at 1 GB per build or app connection (`connect(limit=)`), the checks run in 8 shares (`claims.shares`) in `workers - 1` processes, the claim check keeps its answers packed and reads only its teams' matchups, and the export frees its answer rows once they are written.

- Real export: 5,270 `site_read` answers, none suppressed.

## 20. Pipeline speed and memory (2026-12-16)

Measured on the real data, every command with `--workers 1` inside `systemd-run --user --scope -p MemoryMax=5G -p MemorySwapMax=1G` (peak from the scope's journal line, one command at a time).

| Command (VALORANT) | Before | After |
| -- | -- | -- |
| ingest, cold, all feeds | over 40 min (measured with other jobs running) | 1688 s, 4.2 GB |
| export, wall | 802 to 875 s at about 7.9 GB; killed at 5 GB in the map jobs (5.7 GB peak) | 816 s, 4.5 GB, leak scan clean |
| export, peak of the export process | 5068 MB in the map jobs, before the kill | 3939 MB in the map jobs, 4465 MB in the checks |
| evaluate | 296 s, 2.5 GB | 229 s, 2.4 GB |

What changed: an answer is packed to its zstd frame when built (`passes.dump`), and the spots answer takes its `drawn` count from the utility layer of the same key in the same map job (`passes.dump_spots`), so no JSON text of an answer is held; in one process the located spots of each map are kept as zstd frames of their pickle and unpickled when a claim reads them (`LocatedCache`), where live objects were the largest part of the process; evaluate places each map's casts once for both spot tests (`evaluation._spots_of_map`). Not kept: a single compiled regex for the ingest's line filter (10% on that step, about 2% of a feed).

Answers: the app database tables hash the same between two exports with the final code, `docs/evaluation.md` is byte for byte the same, and the golden test passes. The hash of the code before could not be taken: that export needs about 7.9 GB, so it does not run inside the 5 GB scope.

## 21. Speed review of the review, aim and early-read features (2026-12-16)

Measured on the real data, every command with `--workers 1` inside `systemd-run --user --scope -p MemoryMax=5G -p MemorySwapMax=1G`, one command at a time, peak from the scope's journal line. "Before" is the code with the new features and no speed change (the first export of this round); "after" is the final code. The ingest is cold (every feed read again, since the reader changed to store the view vector).

| Command (VALORANT) | Before | After |
| -- | -- | -- |
| ingest, cold | 1701 s, 4.9 GB | 1625 s, 4.2 GB |
| evaluate | 314 s, 3.0 GB | 342 s, 1.5 GB |
| export, wall (evaluation cached) | 1094 s | 1038 s |
| export, tables / checks | 912 s / 178 s | 861 s / 173 s |
| export, peak of the scope | 5 GB, 592 MB of it swapped | 4.1 GB, no swap |
| export, peak in the map jobs / in the checks | 4455 MB / 4927 MB | 3178 MB / 4243 MB |

Where the memory went: a map's casts were read once per window, and a cast belongs to about 15 windows of its map (lotus: 2.2M cast objects for 150k casts, 2.4 GB). `map_places` now builds one `Cast` and one `Base` per distinct row and shares it between the windows (lotus: 0.85 GB). The aim league index holds the shared casts instead of tuples of its own, and is built only for a spot that already passes the aim gate. The build tables are appended in chunks of 100,000 rows, so a table is no longer held twice while it is written.

What the new features cost (cProfile of one export, 1660 profile seconds): the aim line about 100 (league index 45, line 29, league share 24; reduced by building the index only for a tight spot), concentration and card check 22, early site read 5, the review answers 5.7 s and history and replay 3 s in all. The evaluate tests added 7 s (aim), 2 s (review ledger) and the shared site rows. The cast read of the aim adds 3 floats to a cast in memory (148 MB on lotus before the sharing). The larger part of the export time, the spot search (`side_spots`, 780 profile seconds) and the leak scan walk (270), is work the app did before this round.

Not done: sharing the league index's `TeamCast` tuples between windows (about 85 of the evaluate profile seconds and 135 of the export ones are spent building them) needs a second tuple type per cast or attribute access in the league count loop, which measured 25% slower per cast; left as it is. The evaluate wall time moved from 314 s to 342 s between the two runs with the same tests, which is inside the noise of a shared machine (other agents run jobs on it); its memory halved.

Answers: the hash of every app database table (`apphash.py`, rows decoded and sorted) is the same before and after: `09894dc69ada9aedc5f4c5bcb494b3856bce0b293979564402aa0659e868ff22`. The build database hash is the same before and after the chunked write (`06a0fd96...`), and `docs/evaluation.md` is byte for byte the same.

Decision, features built in this round with their tests: `review_lines` +0.267 [+0.246, +0.286] (4214/5697 lines held against 2693/5697, 554 series); `spots_concentration` +0.047 [+0.016, +0.080] (5375/9898 against 953/2083, 57 teams); `counter_still_holds` +0.336 [+0.268, +0.387] (200/351 against 77/330, 26 teams); `aim_direction` +0.067 [+0.054, +0.079] (8018/8939 against 7417/8939); `operator_timing_windows` marker passed through. These are marked `repeats` from their own `val-scout evaluate` row. `site_read_casts` is marked `history`: the team's own split in the cast area against the league's split in it is -0.003 [-0.006, -0.001] (12499 against 12689 of 25955 right), and the league read is the best simple read the app could show instead; the earlier +0.030 against the team's plain split was the wrong baseline. The review review (2026-12-16) cut the ledger and aim histories by each game's start, not its event's, so a map of an overlapping event played after the next event began is not history; only the aim counts moved (8077/9012 to 8018/8939), the gains did not. The tests of the concentration, card and aim lines run on 6 m and 5 m cells and a thrower's key, the served lines on the production spots and the same gate and hold functions; that difference is the proxy named in each field's description.

## 22. Parallel pipeline within 6 GB (2026-12-16)

Measured on the real data inside `systemd-run --user --scope -p MemoryMax=6G -p MemorySwapMax=1G`, one command at a time, peak from the scope (page cache included).

| Command (VALORANT) | Before (main code) | After |
| -- | -- | -- |
| ingest, cold | 1625 s, 4.2 GB (1 worker); 439 s, 4.4 GB (6 workers, no orjson) | 369 s, 3.7 GB (6 workers) |
| evaluate | 342 s (1 worker) | 147 s, 5.1 GB (6 workers) |
| export | 1118 s, 4.5 GB (1 worker); killed at the checks with 2 workers | 729 s, 6.0 GB (2 workers) |

Workers per command (`cli.WORKERS`): ingest 6, evaluate 6, export 2. Export with 4 and 6 workers was killed by the cap (6 workers within 22 s): a map job reads every window's casts of its map (lotus and haven: 0.9 GB for `map_places`, 2 GB for the job), so the largest maps running together do not fit next to the export process (1.8 to 4 GB). Tried and dropped: a 384 MB DuckDB limit per connection (killed the same way), interned strings in `map_places` (no change in the peak). `malloc_trim` after the answers are written is kept as a guard. Answers: the app database of the branch (2 workers) hashes the same, table by table (316,817 answers), as an export of main's code with 1 worker; the ingest tables hash the same too. The trait hold-out test now counts a player's earlier-event games only from before his next event began (events overlap); on this data the evaluation is identical, so no version changed.

## 23. Export with 6 workers within 6 GB (2026-12-17)

Measured on the real data, main code at `e0969298` (EXPORT_VERSION 78, EVALUATION_VERSION 23) against this branch, same build database and same cached evaluation, one command at a time, memory from the scope's journal line (page cache included). Export and ingest ran under `MemoryMax=8G` (the cap the owner allowed for this round); the export's peak is under 6 GB, so it fits the old cap too.

| Command (VALORANT) | Main | This branch | Workers |
| -- | -- | -- | -- |
| ingest, cold | 313 s, 5.1 GB | unchanged code | 6 / 6 |
| evaluate | 142 s, 5.1 GB | 132 s, 3.1 GB | 6 / 6 |
| export, wall | 649 s, 6.0 GB with 736 MB swapped (at the cap) | 284 s, 5.9 GB | 2 / 6 |
| export, tables (map jobs and the rest) | 409 s | 187 s |  |
| export, checks (leak scan and claims) | 232 s | 92 s |  |
| export at 4 workers | killed at the cap | 386 s, 4.8 GB | 4 |

What made the difference, found by profiling one job (`haven`, 1.9 GB at its end): the plan cut a map's windows into runs, but every run read the casts of all windows of its map (`map_places`), the cast cells and the holder cells of all windows of all maps, and kept every located spot until it ended. Now a job asks for its own windows and the league windows its spots compare with (`spots.place.prepare`, `ByWindow` in `dao/run_cache.py` for the cast cells and holder cells; a window nobody prepared is read when first asked, so an answer never depends on what was prepared), pickles and frees its located spots window by window, and the pool starts a process per job (`max_tasks_per_child=1`), so a job's heap is not carried into the next. Strings of the cast rows are interned (a game's ID was held once per cast). A job of `haven` ends at 1.25 GB instead of 1.9 GB. The export process drops its run caches after the team windows and before the checks, and the checks run at most 3 processes next to it (each claim share holds up to 2 GB). Not kept as the main lever: a smaller DuckDB limit per connection (no change in the peak).

Answers: the app database tables hash the same (sha256 over every table's sorted rows, packed answers decoded; total `65ec57cf0f49d9dd9c18c33e3397276df770cec3d061e0701f92b9ee2966a6b7`) for main at 2 workers and this branch at 4 and at 6 workers (316,817 answers); the evaluation JSON and `docs/evaluation.md` are byte for byte the same.

## 24. Media and places, one way for both apps (2026-12-18)

Media. Files we may commit are in git and ship in the Docker image: flags (flag-icons, MIT), the Riot catalog files the app uses, our own logos, favicon and backgrounds in `frontend/public/`, screenshots in `docs/img/`. They change with the code, work locally and in CI, and roll back with it; they are small (VALORANT 4.2 MB, LoL under 1 MB). Each app's Railway volume (`/data`) holds only what git must not: the app database built from the GRID data, and the team logos (no team gave us permission to commit its logo). Railway volumes attach to one service, so there is no drive shared between the apps; object storage would add keys, a bill and manual uploads for no gain at this size. Move media off git only when it grows to hundreds of MB or changes without code changes. Champion images load from the Data Dragon CDN.

Places. Teams and players share one shape in both apps: `country`, the ISO 3166 code in lower case for the flag (Russia and Belarus are never shown), and `region`, where they are from, for filters ("North America", "Brazil", "Latin America", "Europe", "Korea", "Japan", "China", "Southeast Asia", "Oceania", "South Asia", "Middle East", "Asia-Pacific"). A team's region is its home league's region (a Dutch-owned team in the North American league is "North America"); a player's region follows their country, as Liquipedia shows nationality and region. `GET /api/teams` and `GET /api/players` serve them. The facts are snapshots in `backend/src/<package>/data/` (`teams.json`, `players.json`), refetched by hand: team names from Liquipedia (GRID names mapped in `teams.json` `names`), tags from vlr.gg (VALORANT) and Leaguepedia (LoL), player countries matched by handle and team (vlr.gg event stats for VALORANT, Leaguepedia primary nationality for LoL), with the source and licence in each file's `source`.

## 25. The Open Access download: one game per app, own key (2026-12-19)

- **One game per app.** `val-scout open-access sync` downloads VALORANT only, to `GRID_OA_DIR/val`; the other app downloads its own. The other app downloads its own game under its own key: GRID's terms allow one account per person (2.5).
- **Outside the repo.** The downloads go to a folder beside the repo (`../grid-open-access`), git-ignored and never read by `export`, the API or a route: GRID's terms (5.2) allow no raw or bulk form to leave the machine.
- **Key from the environment only.** `VAL_SCOUT_KEY` is read in `core/settings.py`, kept out of `repr`, and never written to a log, error or file. Architecture tests fail on any other read of the environment.
- **Tested without the network or a key.** The client takes a fake transport; the tests cover the field selection, resume, closed series, data model versions and the rate-limit wait. A real run is by hand.

## 26. A second source and the per-event build tables (2026-12-19)

- **Open Access as rows of the same tables.** The states hold totals only (map, patch, sides, scores, winner, agents, per round the side, the winner and how it was won, the veto with side picks), so nine tables get rows (`games`, `game_team`, `rosters`, `comps`, `rounds`, `team_round`, `series_team`, `vetoes` and the new `side_choices`) with `source = 'open_access'`; the tables that need positions, casts, kills or economy stay starter-only. One schema and one `source` column instead of a second database: a later change can widen the reads with one setting. The states are read one at a time because all of them together do not fit in memory. Team IDs of the second source take the starter's ID for the same Liquipedia name, and the starter's IDs never move.
- **Default reads keep `grid` only.** Every build read goes through `dao/build_reads/sources.py`, which gives each table as the rows of `VAL_SCOUT_SOURCES` (default `grid`), so the answers, the evaluation and the leak scan's counts do not move when the states are in the file. The second source has no positions, casts, kills or economy, so a feature that counts maps from one table and rounds from another would count different games; the sources are joined only where a feature is written for it. Tested: the reads and an export over a build with and without states give the same answers.
- **Check against the starter data.** A series already in the starter data is skipped, but its state is read too and compared with the starter rows; the counts go into the ingest report (`overlap:` rows, [backend guide](backend-guide.md) section 4.8). On the 146 series (368 maps, 15,488 rounds) in both: map, patch, winner, both teams, final sides, scores, event and stage match on 368 of 368 maps; round side and winner on 15,488 of 15,488 rounds; how the round was won on 15,429 of 15,488 (59 rounds differ: the state's objectives and deaths give another end than the feed); the five-agent comps on 734 of 734; the veto steps on 90 of 90 series.
- **Per-event tables** (4.8 of the backend guide) hold what the feeds give beyond the existing columns, for the build database only: `damage_events`, `orb_captures`, `defuses`, `spike_events`, `defender_positions`, `round_times`, `round_clock`, `timeouts`. They hold per-event rows of the licensed feeds, so they stay in `.cache/` and never reach the app database or the repo (the export reads none of them). Damage: the actor's round state carries cumulative damage per source and per body part; an event lists only the sources it touched, so the reader keeps the last value per source and stores the step; enemy damage only; a reversed event restores the value before it. Check: per attacker and round, the summed steps equal the round's `damageDealt` total (the ingest report's `damage:attacker_rounds` and `damage:sum_matches`).
- **Data checks (2026-12-19).** Of 15,474 Open Access maps, 246 have a score that disagrees with their rounds: every one has fewer round wins than the score. In 241 the match-ending round is in the state with `finished: false` and side `none`, so it is not read (a round without a finish or a side is not counted); the five others miss one to three rounds. The score stays as the state gives it, the count is in the report (`open_access:score_mismatch`) and the rounds of these maps are one short, the last one. A damage recount through `team_round` differed from the direct one on 22 of 1,096 team-map keys: `attacker_team` was the one team column that ingest did not move to the joined team ID, so the damage of a team GRID splits over IDs sat under the old ID. Fixed (`ingest/teams.py`); 27 damage events (of 1,086,085) lie in a round that has no `team_round` row and stay in `damage_events`.
