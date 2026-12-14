# val-tactical-scouting-utility-placement-operator-profiler

VALORANT scouting tool for Cloud9 coaches (Cloud9 x JetBrains Hackathon 2026, Category 1): utility placement habits and Operator profiles, every number with its `x/n rounds`.

## Docs

- [docs/backend-guide.md](docs/backend-guide.md): how the backend works, endpoint by endpoint.
- [docs/decisions.md](docs/decisions.md): why DuckDB; the privacy floor and leak scan; the app database shape; the one-game rule and remainders; what repeats.
- [docs/jetbrains.md](docs/jetbrains.md): how JetBrains tools and AI agents were used.

## Prerequisites

- Python 3.14 and [uv](https://docs.astral.sh/uv/).
- The GRID data repo next to this one (`../stl-hackathon-2026-grid-starter`), or set `STL_DATA_DIR`.

## Commands

```sh
uv sync
uv run val-scout ingest        # about 5 minutes: builds the build database .cache/build.duckdb
uv run val-scout export        # the aggregate-only backend/data/app.duckdb, leak-scanned
uv run val-scout serve         # needs export first; http://127.0.0.1:8200 over backend/data/app.duckdb, demo at /, API docs at /docs
uv run val-scout openapi       # regenerate contract/openapi.json after API changes
uv run pytest                  # unit and integration
uv run pytest -m e2e           # the real server over HTTP
uv run prek install            # once
uv run prek run --all-files    # lint and format
```

CI runs prek, `uv run pytest -m "not e2e"` (unit and integration), the contract check, the demo page tests and the frontend checks; e2e runs locally. A fresh clone runs `ingest`, then `export`, then `serve`: the app database is built from GRID data and never committed. `demo/index.html` is a plain test page over the API (see `demo/README.md`), not the product UI.

## Environment

| Variable | Default | Meaning |
| -- | -- | -- |
| `STL_DATA_DIR` | `../stl-hackathon-2026-grid-starter` | GRID data repo (read only) |
| `VAL_SCOUT_APP_DB` | `backend/data/app.duckdb` | The app database the API reads, written by `export` (relative to the working directory); `serve --data` overrides it |
| `VAL_SCOUT_PASSWORD` | unset | Password gate (HTTP Basic, any user name) on every route |
| `VAL_SCOUT_CORS_ORIGINS` | unset | Comma list of browser origins allowed to call the API; unset: localhost, 127.0.0.1 and `file://` pages only |
| `VAL_SCOUT_RATE_LIMIT` | `300` | Requests a minute per client before 429, counted per replica |
| `VAL_SCOUT_CLIENT_IP_HEADER` | unset (`x-real-ip` in the image) | The proxy header that names the client; unset: the socket peer, forwarded headers ignored |

## One data path

The API reads only `backend/data/app.duckdb`, written by `val-scout export` and checked by its leak scan (no GRID IDs, games, rounds, dates or evidence lists; team x map x event units of fewer than 2 maps left out of every level; 500 cm map cells with at least 8 samples), the same locally and on Railway; `val-scout serve` refuses to start without it. Teams are slugs (`cloud9`) and players handles. Filters are `window` (`all`, a season such as `2025`, or an event slug listed by `/api/teams/{team}/filters`), `map`, and `opponent` for the matchup and the sheet. Map views are counted cells, never single positions.

### Deploy the demo

CI has no GRID data: the code deploys from GitHub Actions, the data from a machine that has it:

1. `uv run val-scout ingest` and `uv run val-scout export`; the export fails if its leak scan finds anything and leaves the previous `backend/data/app.duckdb` as it was, so check its exit code before you upload.
1. Check it locally: `uv run val-scout serve`.
1. Railway, once per app: create the project, `railway login`, `railway link`, then `npm install` and `railway config apply` (`.railway/railway.ts`: the `roundbook` service from the `Dockerfile`, a volume at `/data`, Amsterdam, health check, restart policy, no sleep, 1 vCPU and 1 GB at most). In the dashboard generate a domain and set `VAL_SCOUT_PASSWORD`. In GitHub: the secret `RAILWAY_TOKEN` (a project token of the production environment) and the variables `RAILWAY_SERVICE` (`roundbook`) and `RAILWAY_URL` (the domain, with `https://`).
1. Code (`.github/workflows/deploy.yml`): a pull request that touches the image builds it; when `ci` passes on `main`, the workflow runs `railway up`, waits for `/api/health` and writes the URL and the health answer to the run summary. It also runs by hand (`workflow_dispatch`). A change to `.railway/` is planned on its pull request and applied on merge (`.github/workflows/railway-config.yml`).
1. Data: `deploy/railway-data.sh roundbook` uploads `backend/data/app.duckdb` to the volume and restarts the service. GitHub never sees the file; until the first upload the container waits. The password gate lets `/api/health` through. The rate limit counts per replica and per client from Railway's `X-Real-IP` header (`VAL_SCOUT_CLIENT_IP_HEADER`, set in the image).

`backend/data/` never goes into git.

## Data rule

GRID data is licensed for this hackathon only. Never commit it, or anything built from it: `.cache/`, `backend/data/`, CSV and `.zst` files are git-ignored. Only aggregated results may appear in the hosted demo.

## Riot legal notice

val-scout is not endorsed by Riot Games; VALORANT is a trademark of Riot Games, Inc. No Riot art, logos or icons are used. The `demo/index.html` footer shows this notice.
