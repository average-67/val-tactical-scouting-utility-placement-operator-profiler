# AGENTS.md (backend)

FastAPI API over the results-only app database (DuckDB through SQLAlchemy Core). How the parts fit together: [docs/architecture.md](../docs/architecture.md); environment variables: [docs/deploy.md](../docs/deploy.md); decisions: [docs/decisions.md](../docs/decisions.md). Design notes, research and reviews are in the research archive outside the repo (`../research/val/`, never pushed).

## Structure

The same layout as the League of Legends app; these files are the same text in both apart from the package name, change both together: `core/evidence.py` (`Share`, `THIN`, `Evidence`), `core/order.py` (`ranked`), `core/errors.py`, `api/cache.py` (`AnswerCache`), `api/errors.py`, `dao/engine.py`, `dao/profiles.py`, `openaccess/` and the rate limit in `api/app.py`. `core/game.py` holds what differs for modules that are otherwise shared (names, port, page events, help texts), so `core/settings.py`, `core/evidence.py`, `core/stats.py`, `cli.py`, `dao/run_cache.py`, `export/phase.py`, `mcp/server.py` and `mcp/tool.py` stay free of game text. Code lives in `src/val_scout/`; `tests/` mirrors it.

- `ingest/`: reads the GRID feeds (`stream.py` decodes the feed and keeps the series state, `game.py` reads one series' events into state, `rows.py` turns that state into rows, `metrics.py` holds the pure counting rules, `damage.py` and `events.py` the damage steps and the objective rows, `open_access.py` the second source read from the Open Access states and `overlap.py` its check against the starter data) and writes the build database `.cache/build.duckdb` as plain rows (`dao/build_store.py` `write`, schema in `dao/build_schema.py`, every row tagged `source`), with `ingest_report.json` beside it. Nothing else writes the tables; `ingest/` never imports SQLAlchemy.
- `dao/`: the only code that defines the tables and runs queries (`tests/unit/test_build_reads_only_in_dao.py` fails on `select`, `text`, `insert`, `update`, `delete`, `execute`, `exec_driver_sql`, `scalar(s)`, `sql`, `query` or `read_database` calls, or importing the SQL builders from sqlalchemy, outside it, and on `dao/` importing `services` in any form). Build-database reads are module functions over the connection in `dao/build_reads/`, over the tables of `sources.py` (the rows of `VAL_SCOUT_SOURCES`, default `grid` only) (`units.py` the kept windows and public-key rows, `kept.py` the export's kept tables, `rounds.py` habits, records, players, Operator and weapon holds, `money.py` gear and credits by round, `positions.py` positions, cells and landmarks (`minimap_sql.py` the SQL builders that place a position on the minimap), `vetoes.py`, `utility.py` casts and charges left per player and map, `evaluation.py`); the services fold their rows, and `dao/run_cache.py` holds `per_run` and `clear` (the per-connection cache of one export run), `by_window.py` the reads cached per window and `stored.py` the temporary tables many queries join. The app reads `catalog.py` (`Catalog`: health, teams, windows, filters, maps, outlines), `answers.py` (`AnswerKey`, the one place an answer key is built, in `ANSWER_KEY` order; `AnswerDao`: `read(key, weapon=)` returns the stored answer or raises the 404, `page(...)` reads a page's answers at once, manifest) over the app database (`app_schema.py`); `app.py` (`AppDao`) gives the leak scan every table.
- `services/`: turn DAO results into answers. The team features each have `build(conn, team, window[, map_name])` over the build database and run at export time only; the matchup and the sheet are composed at request time from stored answers. `schemas/` holds the Pydantic models of the contract, one module per area (`window.py`: `Window` and `Windowed`). `api/routes/` (`catalog.py`, `team.py` the stored answers, `composed.py` veto plan, counters, matchup and sheet; shared parts in `api/params.py`, `deps.py`, `responses.py`) only connects HTTP to services. Exception: `api/deps.py` imports `AnswerDao` for the team features.
- One data path ([docs/decisions.md](../docs/decisions.md)): every route reads the app database written by `val-scout export` through `Catalog` and `AnswerDao`; `val-scout serve` refuses to start without it, and a database exported by older code (`EXPORT_VERSION` in `core/rules.py`) stops at the first catalog read. The app never imports polars, numpy, pandas, pyarrow or scikit-learn (`tests/unit/test_slim_import.py`).
- `export/`: `kept_rows.py` reads the kept part of the build database as plain rows (every valid map of a team at every level; teams as slugs, players as handles), `catalog_rows.py` the team catalog and the outlines, `answer_rows.py` the answer rows and the filter values, `build.py` wires the export (team features per window, then the write to `backend/data/app.duckdb`), `map_jobs.py` the per-map work that runs in worker processes, `passes.py` the pure passes over rows (grouping, answers and manifest rows), `layout.py` the key parts each stored feature is written at (the writer checks every row against it; `tests/unit/export/test_layout.py` ties features to layout, answer reads and routes), `leak/` is the leak scan (`payload.py` key and value rules, `answers.py` one stored answer, `scan.py` the walk over the tables; last step of export: a finding fails it and the database is not moved into place), `claims.py` compares the request-time sheet and counters with ones counted anew from the build database.
- `api/`: `create_app(settings)` over `settings.app_db`: rate limit, password gate, CORS, `AnswerCache` and gzip as plain middleware (settings: [docs/deploy.md](../docs/deploy.md)). An unknown `window` answers 404 and `/filters` lists the valid windows with their games.
- `core/settings.py`: `Settings.from_env()`, the only reader of the environment, and the fixed paths (`REPO`, `CONTRACT`, `APP_DB`, the build database, `frontend/dist/`), anchored to the repo root whatever the working directory (`STL_DATA_DIR` stays relative to it). `api/policy.py` (`RequestPolicy`) checks team, window and opponent once against the `Catalog`; `rules.py` holds `EXPORT_VERSION`, the counting thresholds and the spot `habit` rule.
- `openaccess/`: `val-scout open-access sync` and `status`, which download this game's GRID Open Access data outside the repo (`client.py` the GraphQL client, the key from `Settings`, never logged; `sync.py` the catalog, states and resume). A command package like `ingest/`: nothing imports it, and it imports only `core`. Both apps keep the same names; only `core/settings.py` reads the environment (`GRID_OA_DIR`, `VAL_SCOUT_KEY`; a test fails on any other `os.environ` or `getenv`).
- Second source: `ingest/open_access.py` reads the Open Access states in `Settings.open_access_dir` (`ingest --open-access DIR` overrides it) as rows with `source = 'open_access'` (the starter's are `grid`); a series already in the starter data is skipped and compared instead, a missing folder is logged and skipped. The build reads in `dao/build_reads/sources.py` keep only the sources of `Settings.sources` (`VAL_SCOUT_SOURCES`, default `grid`), so `evaluate` and `export` do not move with the extra rows. Same names in both apps.
- `cli.py`: the `val-scout` commands; `jobs.py` holds `ingest`, `export` and `evaluate` and loads only when one runs.

## Commands and shared code

Layers, bottom up: `schemas/enums.py` and `schemas/base.py`, `core/` (imports only those from `schemas`), the rest of `schemas/`, `dao/`, `services/`, then the command packages; a package imports only below it, and `ingest/` imports no SQLAlchemy (`tests/unit/test_layers.py`). Code is grouped by command; a command package never imports another (`tests/unit/test_layers.py`) and the shared packages import no command package.

| Command | Package | Entry |
| -- | -- | -- |
| `ingest` | `ingest/` | `jobs.run_ingest` |
| `export` | `export/` | `jobs.run_export` |
| `evaluate` | `evaluate/` | `jobs.run_evaluate` |
| `serve`, `openapi` | `api/` | `cli.py` |
| all | `core/`, `dao/`, `schemas/`, `services/` | shared |

No exceptions: `export/build.py` takes the evaluation as an argument and the worker pool is shared in `dao/build_pool.py`.

## Module map

| Path | Holds | Reads from |
| -- | -- | -- |
| `ingest/` | GRID feeds to the build database (`stream.py`, `game.py`, `metrics.py`, `build.py`, `report.py`) | `STL_DATA_DIR` |
| `dao/` | table definitions (`build_schema.py`, `app_schema.py`), `engine.py`, writer `build_store.py`, build reads `build_reads/`, run cache `run_cache.py`, worker pool `build_pool.py`, readers `Catalog`, `AnswerDao`, `AppDao` | DuckDB |
| `services/` | feature logic, `build(conn, team, window, ...)` per area; `rows.py`, `accuracy.py`; packages `spots/` (`build.py` builds on `cluster.py` casts, indexes, centres, and `shares.py` share counting; `picks.py` the one place that picks which spots a page shows), `operator/` (`holds.py`, `timing.py`), `veto/` (`history.py` the record, `form.py` what earlier series say per map and the weights, `plan.py` the steps) | `dao`, `schemas`, `core` |
| `schemas/` | Pydantic models per area, `enums.py` (every code a `StrEnum`), `base.py` (`Out`), `common.py`, `errors.py` | `core` |
| `core/` | `evidence`, `order`, `floor`, `rules`, `windows`, `ranges`, `points`, `abilities`, `callouts`, `minimaps`, `counters`, `stats`, `settings`, `errors` | nothing above it |
| `export/` | app database writer (`build.py` wiring, `map_jobs.py` worker side, `passes.py` pure passes, `layout.py` stored grain, `kept_rows.py`, `answer_rows.py`, `catalog_rows.py`, `near.py`), leak scan `leak/`, claim check `claims.py` | build database, `services` |
| `evaluate/` | the run `evaluation.py` (which tests, in what order), one module per test: habits by date `halves.py`, rates by event `across_events.py` (on `event_holdout.py`), spots `spots_team.py` and `spots_player.py`, `first_ban.py`, veto plan `veto_holdout.py`, player tests `player_holdout.py`, `site_holdout.py` (the site read) and the others; shared: statistics `bootstrap.py`, the event-by-event walk `walk.py`, note building `notes.py`; report `markdown.py` | build database, `services` |
| `api/` | `create_app`, `contract`, `cache`, `routes/` (`catalog`, `team`, `composed`), `params` (query and path types), `deps` (dependencies), `responses` (error docs, `reply`, `scoped`), `policy`, `errors` | app database |
| `jobs.py` | `ingest`, `export` and `evaluate` entry points; the evaluation cache beside the build database | all of the above |
| `cli.py` | `ingest`, `export`, `evaluate`, `serve`, `openapi` | `jobs` (lazily), `api` |

## Rules

- GRID data and anything built from it (`.cache/`, CSV, `.zst`, `backend/data/app.duckdb`) is never committed.
- The app database holds results only, no GRID rows or IDs: the export's leak scan holds that line; never relax it to make a route answer. Small samples are shown with the thin mark, not hidden.
- Every number carries its sample: a `Share` with `count` and `total`, shown as `count/total rounds` in any text.
- Nothing is hidden for a small sample; the client greys a small `total`. The leak scan fails a forbidden column or key, a GRID ID, a grid finer than 20, a coordinate off a cell centre and a counter or near count under 8.
- Model names are noun plus role suffix and unique across modules; import from the area module, no re-export hub.
- No `# fmt: skip` and no `type: ignore`; a `noqa` only with its reason, when the fix would be worse.

## Conventions

- Fix ruff findings instead of adding `noqa`; add a rule to the ignore list only with a reason.
- Tests build GRID-shaped data in code (`tmp_path`) and never read the real data repo. `tests/unit/{core,services,ingest,export,evaluate,api,schemas}` (no database: nothing there opens DuckDB), `tests/integration/{dao,services,api,export,ingest}`, mirrored by package (`services/spots/`, `export/leak/`) (DAOs, services, ingest, the export and the app over fixture build and app databases), `tests/e2e` (real uvicorn over HTTP, several `PYTHONHASHSEED` values); the marker `unit`, `integration` or `e2e` comes from the top folder (`conftest.py`), and pytest runs in importlib mode without `__init__.py` files. Shared helpers (GRID-shaped fixtures, the route lists, the made-up league, the subprocess server) live in `tests/support/` and import as `support.*`; `conftest.py` holds only fixtures. The default run skips e2e: `uv run pytest -m e2e`.
- Every query that feeds an ordered answer ends in a tie-breaking `order_by`; sort before any cut or sample; rank with `ranked()`.
- Comments are `#` lines above heavy logic only; no docstrings on obvious code (ruff `D` is off).
- Exception: Pydantic models in `schemas/` (and `Share`) carry a one-line class docstring and `Field(description=...)`; they are the API docs in `contract/openapi.json`.
- After changing API models or routes, run `uv run val-scout openapi` to regenerate `contract/openapi.json`.
- `val-scout ingest` writes sorted tables, the derived tables and an `ingest_report` table (also `ingest_report.json` beside the build database) and logs it. `ingest`, `export` and `evaluate` live in `jobs.py`, which `cli.py` loads only when one of them runs, so `serve` and `openapi` import no ingest or export code. The CLI is `main(argv) -> int`: status goes to logging, a failed `openapi --check` returns 1.

### REST and API contract

- Resource first, plural nouns, ids in the path (`/api/teams/{team}/veto`); `window`, `map` and `opponent` are query parameters. `/api` prefix, kebab-case segments, snake_case JSON, no version segment: `contract/openapi.json` is the version.
- 200 read, 404 unknown team, opponent, window or nothing stored for the key, 422 bad or contradictory parameters, 405 wrong method, 401 and 429 from the gate and the limit. Every 4xx body is `ErrorOut {code, params}`; the API sends codes, never prose. No RFC 9457 `problem+json`.
- One endpoint per feature, answered from the stored answer for its key (`AnswerDao`). `/api/health` returns `status` (`ok` or `no_data`) with the data cut and counts.
- `operation_id` is the function name (`generate_unique_id_function`), `separate_input_output_schemas=False`, every route has one tag, 404 and 422 `ErrorOut`. `tests/unit/test_openapi_conventions.py` checks the spec: every operation has an id, tags and `ErrorOut` responses, and no inline `enum`.
- `contract/openapi.json` is generated (`uv run val-scout openapi`, sorted keys), never edited; `--check` runs in CI and in the e2e test against the served spec.

### FastAPI and Pydantic

- One `APIRouter` per area in `api/routes/`, shared parameters in `api/params.py`, dependencies in `api/deps.py`, response helpers in `api/responses.py`; tests use `dependency_overrides`. Domain errors live in `core/errors.py`, one handler maps them to `ErrorOut`.
- Every code is a `StrEnum` in `schemas/enums.py` (a named `$ref` in the contract), never an inline `Literal` in a model. Response models extend `Out` (frozen). Nullable fields have an explicit `= None`. No anonymous nested dicts: use a named model.
- `/docs` and `/openapi.json` stay on; the built frontend (`frontend/dist/`) is mounted at `/` after every API route, when it is there.

### Storage and tools

- One data path: the API reads `backend/data/app.duckdb` only. Never read `.cache/build.duckdb` or GRID files from a route. Why DuckDB: [docs/decisions.md](../docs/decisions.md).
- Queries are SQLAlchemy Core over DuckDB; table definitions live only in `dao/*_schema.py`. No polars, numpy, pandas or pyarrow: plain rows and DuckDB SQL.
- `core/floor.py` holds the grid and the forbidden columns; `export/leak/` fails on a leak.
- Ruff `select = ["ALL"]` with short reasoned ignores; ty on py314, pinned by `uv.lock`; prek runs format, lint, ty and `uv lock --locked` on commit, pytest on push, and the `type(scope): summary` check on the message. CI: prek; `uv run pytest -m "not e2e"` (unit and integration), the contract check; the frontend job; e2e runs locally.
- Ports: LoL 8100, VALORANT 8200.

### Railway

- The root `Dockerfile` builds two stages: `node:24-slim` runs `npm ci` and `npm run build` in `frontend/`; `python:3.14-slim` installs the main dependencies only (`uv sync --package val-scout`, frozen, no dev group) and the source, and copies the built app to `frontend/dist/`, which the API serves at `/` (a deep link gets `index.html` with status 200). The `.dockerignore` is an allowlist and the licence gate: no data file enters the image.
- The app database lives on a Railway volume at `/data` (`VAL_SCOUT_APP_DB=/data/app.duckdb` in the image). The manual script `deploy/railway-data.sh <service>` (never run by CI) uploads it (`railway volume files upload`) and runs `railway redeploy`. The container waits for the file before `serve` starts.
- `.railway/railway.ts` (Railway infrastructure as code; `railway.json` is closed to new services and ends on 2027-01-01): the service, the volume, region, health check `/api/health` (300 s, so a first deploy can wait for the upload), restart on failure, no sleep, resource caps. Applied by hand with `railway config apply`. No GitHub workflow deploys or calls Railway; deploys are manual.
- Measured 2026-12-13 with a local `docker build` and the database on a mounted folder: image 460 MB, the server at 160 MiB of memory after start. One process: the cache, the rate limit and `gc.freeze()` after the warm-up are per replica.
- `VAL_SCOUT_CLIENT_IP_HEADER=x-real-ip` in the image: the rate limit keys on Railway's client address header. Unset (local), it keys on the socket peer and ignores forwarded headers.

## Commands

Run from the repo root: `uv run pytest` · `uv run ruff format` · `uv run ruff check --fix` · `uv run ty check`
