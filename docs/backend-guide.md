# Backend guide

How the backend works: the export, the storage path, the evidence type and the commands. The layout, rules and conventions are in [backend/AGENTS.md](../backend/AGENTS.md); the endpoints are in `contract/openapi.json` (generated, never edited); decisions with their measurements are in [decisions.md](decisions.md).

- No real team-level number from the GRID data appears here (data licence).
- "Map" means one valid VALORANT map (`session_valid = True`); "round" is one round of it.

______________________________________________________________________

## 1. Export and the app database

`val-scout export` writes `backend/data/app.duckdb` from `.cache/build.duckdb` through the services: aggregates only, under the privacy floor (`core/floor.py`), then the leak scan (`export/check.py`) fails the run on any finding. The API reads only that file.

Export (`export/`): `keep.py` reads the kept part of the build database as plain rows (team x map x event units of 2+ maps, at every level; teams as slugs, players as handles), `counters.py` the team catalog and the map outlines, `answers.py` the filter values, `build.py` runs the team features per window (habits per window and map, the map views per kept map, walked window by window and map by map with each team's counters and each pair's near casts, then the reference), and `check.py` is the leak scan over every table of the app database: the last step of export (a finding fails it and the database is not moved into place) and `tests/integration/export/`. `claims.py` runs after it: each team's sheet in a window is composed from the stored answers by the request code and compared with one composed from answers counted anew from the build database, and each pair's counters (their spots and `hit`) likewise; a mismatch is a finding (about 3.5 minutes on the real data). `build.py` reads the build database through SQLAlchemy Core, applies the floor on the answer models (no evidence lists, form or match history) and writes `backend/data/app.duckdb` (answers keyed by feature, team, window, opponent, map, side, agent, player and slice) with `dao/build_store.py` `write`. The spot search (plain Python, `services/{spots,maps}.py`, `export/near.py`) runs here only.

Team features (`services/{players,veto,veto/plan,habits,overview,operator,operator_timing,maps,spots}.py`): each `build(conn, team, window[, map_name])` reads the build database with SQLAlchemy Core (tables from `dao/build_schema.py`; `team` is the GRID team ID) and returns its `<Feature>Out`, or None when there is nothing to store (under 2 vetoed series, no kept map). `services/rows.py` is the kept rule in SQL (`kept()`: kept team-games once per window, with the window's label) and the public keys (`team_ids`, `handles`: team slugs and player handles from each ID's latest name). Every count is read once for all teams and kept per connection until the export clears it. They run at export time only; `api/routes/team.py` serves `GET /api/teams/{team}/{players,veto,veto/plan,habits,overview,operator,operator/timing,maps/utility,spots,matchup,sheet}` from `AnswerDao` (nothing stored for the key: 404 `no_games_in_window`). Their window is `all`, a season or an event slug (unset: the team's latest season), over kept units only; habits also take `map`, and their league is every other team in the same window and map; operator timing, the utility map and spots need `map` (422 `map_required`). The map views count cells of a `GRID` x `GRID` frame (`core/floor.py`) on the official minimap image: `core/minimaps.py` holds, per map, the Riot VALORANT content catalog's id and transform (release 13.11; `u = y * x_mult + x_add`, `v = x * y_mult + y_add`, both 0..1 from the image's top-left, so the game's x runs up the image and y to the right). Every layer (`MapLayer`, `SpotsOut`, the outline's callouts) carries `frame: {image: "val-catalog:<map uuid>", grid, origin: "top-left"}`; cell = row * grid + col with row 0 at the top; `MapLayer` also has `u` and `v`, one cell-centre value per row, `(col + 0.5) / grid` and `(row + 0.5) / grid`. Positions are placed in SQL (`services/maps.py` `cell`, `frame_table`); a position off the image is dropped, and a map with more than 1 in 100 off its image raises (a wrong transform), as does a spot centre off the image. Cells have `MIN_CELL` samples only and carry no raw position. `GET /api/maps/{map}/outline` keeps its data-derived box and bins as the fallback drawing. Spots find the team's places per side (plain Python, at export only) and keep the 8 most used of each utility class with 2+ maps. The matchup (`services/matchup.py`, `opponent` required; 422 `invalid_opponent` for the team itself or a team without the window) is composed at request time: both teams' stored overview and Operator, their all-maps habits side by side, and counters. The export stores only the counter parts: per team and window its counter spots (feature `counters`: per map its 3 busiest defense spots with n >= 8), and per ordered pair (feature `matchup`, keyed by opponent) only the spots the opponent cast near, each ability with `MIN_CELL` casts or more within 8 m on attack (counted from the spot centres in centimetres at export, `export/near.py`, and never stored; no row when none). The sheet (`services/sheet.py`) is composed at request time from the stored overview, veto, Operator, habits, spots and counter answers. `GET /api/teams/{team}/sheet.pdf` takes the same parameters and answers the same sheet as an A4 PDF (`services/sheet_brief.py` turns the sheet into key points and tables, each number with its `x/n` sample and hidden values as `hidden`; `services/sheet_pdf.py` draws it with fpdf2 and the bundled DejaVu Sans in `assets/`, so Latin, Greek and Cyrillic names print; Chinese, Japanese and Korean names do not). `GET /api/reference` (`services/reference.py`) is one stored answer (feature `reference`, every key part empty): the habit test notes, the league Operator figure and the outline label codes. The habit notes come from `export/evaluation.py`: `val-scout evaluate` runs the repeat tests (each team's kept maps split by date; Spearman, Brier skill or share gain with a 95% bootstrap interval over teams), writes `docs/evaluation.md` and caches them as `build.evaluation-v<N>.json` beside the build database; `val-scout export` reuses a cache newer than the build database and otherwise runs them itself.

Economy (`services/overview.py`, `economy` in the overview answer): the team's round win rate per buy kind, x/n rounds, over its kept maps. The buy kind is decided at ingest from the team's loadout value (sum of the five players' loadout at the end of the buy phase): pistol is the first round of each half whatever the loadout, then under `ECO_LOADOUT` (10,000 credits) eco, under `HALF_LOADOUT` (20,000) half, from there full. Each row carries `loadout_from` and `loadout_below` so the coach sees how the kind was decided; the four rounds counts add up to `rounds` and the export hides the smallest one when the rest leave one round, in rounds or in wins (`export/remainder.py`).

Operator pickups (`services/operator.py`, `pickups` and `pickups_precise`): GRID has no weapon pickup events (only the spike), so a pickup is seen only through a kill: a round where a player with no Operator at the end of the buy phase killed with one (x/n rounds where the team killed with an Operator). The kill is the first sign of the pickup, so its time and spot are an upper bound, not the pickup's. `pickups_precise` counts the pickup rounds whose kills all carry the killer's position and a round clock; on the real data that is every one, so the flag is shown, not used as a filter. Operator holders in `operator_sources` still come from the buy-end loadout.

For a listed team, an absent veto returns 404 `no_games_in_window` (no kept series with recorded veto steps) or `below_privacy_floor` (one); `veto/plan` (`services/veto_plan.py`, `opponent` required) is composed at request time from the two stored veto answers: the team's and the opponent's first ban and pick, then the likely decider, each with its x/n series and a verdict code (the team's verdict follows its first-ban step: `habit` in the meta window, `history` otherwise, `too_few` with no first ban in 2+ series, `no_data` without a stored veto and then no step, never a 404; a step with no map left is `too_few`). The decider is one team's own x/n, not a sum, because the stored answers hold no series ids and the two teams' shared series would count twice. The veto `after` rules (once X is out, they pick Y; 4+ series, 2+ times, above the pick's overall share) are ranked by the rate shrunk towards the team's overall share of that pick (`core/stats.py` `shrink_mean`, weight `FOLLOW_PRIOR` = 4 series); the raw x/n stays on each rule. Each veto map also has `decider` (x/n series left as the decider); the export hides the smallest shown first-ban, pick or decider part when the parts leave one series (`export/remainder.py`). A matchup missing a required overview or habits answer returns 404 `no_games_in_window`, while an absent optional pair-counter row still permits a composed matchup.

## 2. DuckDB, one data path

Ingest writes the build database `.cache/build.duckdb`; export writes the app database `backend/data/app.duckdb`; the API opens the app database read-only through `dao/catalog.py`, `dao/answers.py` and `dao/counters.py`. Queries are SQLAlchemy Core with an explicit `order_by`. No Parquet, Polars, pandas or pyarrow.

## 3. Evidence types ([evidence.py](../backend/src/val_scout/core/evidence.py))

- **`Rate(x, n, unit)`**: frozen; computed `low` and `high` (95% Wilson range of `x/n`, null when `n == 0`) and `thin` (`n < 8`); `hidden` is true when the privacy floor removed the count (`x` = `n` = 0). Units: `rounds`, `maps`, `series`, `casts`, `deaths`, `attackers`, `duels`.
- **`wilson(x, n)`**: 95% Wilson score interval (`Z95 = 1.959964`), `(None, None)` when `n = 0`.
- **`ranked`** (`core/order.py`): ties by name, never by insertion order.

How the "x/n" rule is enforced: by type where a number is a `Rate`; by convention for the rest, each bare number next to a sample size. No test fails on a bare float, so this is review discipline.

______________________________________________________________________

## 4. How to use it

### 4.1 Commands

All from the repo root with `uv run val-scout ...` ([cli.py](../backend/src/val_scout/cli.py); `ingest` and `export` run in [jobs.py](../backend/src/val_scout/jobs.py)):

| Command | What it does |
| -- | -- |
| `ingest [--data DIR] [--out FILE] [--workers N]` | Read the GRID data into the build database `.cache/build.duckdb` (defaults: `STL_DATA_DIR` or `../stl-hackathon-2026-grid-starter`). |
| `export [--build FILE] [--out FILE]` | Write the app database `backend/data/app.duckdb` and leak-scan it; exit 1 on findings. |
| `serve [--data FILE] [--host H] [--port P]` | Serve the API over the app database (defaults 127.0.0.1:8200); refuses to start without the file. The repo `demo/` page is served at `/` unless `VERCEL` is set. |
| `openapi [--out FILE] [--check]` | Write `contract/openapi.json`; `--check` fails if out of date (CI). |

Other repo commands: `uv run pytest` (unit and integration), `uv run pytest -m e2e`, `uv run prek run --all-files`. CI: prek; `uv run pytest -m "not e2e"`, the contract check and the demo page tests; the frontend job.

### 4.2 Environment

Serving (`api/app.py`): `create_app(settings)` over `settings.app_db` (`VAL_SCOUT_APP_DB`, default `backend/data/app.duckdb`; anchored to the repo, so the same file from any directory). Plain middleware: `VAL_SCOUT_RATE_LIMIT` requests a minute per client IP (default 300; the first hop of `x-forwarded-for`, which Vercel sets), `VAL_SCOUT_PASSWORD` adds HTTP Basic on everything, `VAL_SCOUT_CORS_ORIGINS` is a comma list of allowed browser origins (unset: localhost, 127.0.0.1 and `file://` pages), `AnswerCache` (`api/cache.py`, LRU) keeps the last 64 GET answers of `/api/`, keyed by path and the query parameters the route declares (the database is read-only while the app runs), gzip. CORS is the outermost middleware, so a preflight is answered before the password gate. An unknown `window` answers 404 and `/filters` lists the valid windows with their games.

- `STL_DATA_DIR`: the GRID data repo (ingest only).
- `VAL_SCOUT_APP_DB`: the app database (default `backend/data/app.duckdb`). Paths and settings live in `core/settings.py`.
- `VAL_SCOUT_PASSWORD`: when set, HTTP Basic (any user name) in front of every page and answer.
- `VAL_SCOUT_CORS_ORIGINS`: comma-separated browser origins allowed to call the API. Unset: local pages only.
- `VAL_SCOUT_RATE_LIMIT`: requests per minute per client (default 300, kept in the process, so per instance).

### 4.3 Vercel ([backend/vercel.json](../backend/vercel.json))

Project root `backend/`, entrypoint `src.val_scout.api.vercel:app` in `[tool.vercel]`. Deploy with `vercel deploy` from `backend/` after `val-scout export`: `backend/data/app.duckdb` is git-ignored, so a Git-connected deploy would ship without it. `backend/.vercelignore` lets only `data/app.duckdb` through from `data/`. See the README and [decisions.md](decisions.md).

### 4.4 The `.http` files ([backend/http/](../backend/http/))

`catalog.http`, `team.http`, `operator.http` and `errors.http`. Variables come from the folder's JetBrains HTTP Client environment file.
