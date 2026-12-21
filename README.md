# val-tactical-scouting-utility-placement-operator-profiler

VALORANT scouting tool for Cloud9 coaches (Cloud9 x JetBrains Hackathon 2026, Category 1): utility placement habits and Operator profiles, every number with its `x/n rounds`.

## Docs

- [docs/backend-guide.md](docs/backend-guide.md): how the backend works, endpoint by endpoint.
- [docs/features.md](docs/features.md): every feature the API serves with its evidence code and held-out number, what was removed and why, what was not built.
- [docs/decisions.md](docs/decisions.md): why DuckDB; the data rules and leak scan; the app database shape; the one-game rule and remainders (dropped); what repeats.
- [docs/frontend-guide.md](docs/frontend-guide.md): how the React app finds a page, follows a request and shows evidence; how to run it.
- [docs/evaluation.md](docs/evaluation.md): what repeats (generated).
- [docs/jetbrains.md](docs/jetbrains.md): how JetBrains tools and AI agents were used.

## Prerequisites

- Python 3.14 and [uv](https://docs.astral.sh/uv/).
- Node 24 and npm, for the frontend.
- Google Chrome, for the frontend e2e tests (no browser is downloaded).
- The GRID data repo next to this one (`../stl-hackathon-2026-grid-starter`), or set `STL_DATA_DIR`.

## Commands

### Backend

Run from the repo root:

```text
uv sync
uv run val-scout ingest        # about 5 minutes: builds the build database .cache/build.duckdb
uv run val-scout open-access sync  # downloads VALORANT Open Access data to ../grid-open-access/val (needs VAL_SCOUT_KEY)
uv run val-scout export        # the results-only backend/data/app.duckdb, leak-scanned
uv run val-scout serve         # needs export first; http://127.0.0.1:8200 over backend/data/app.duckdb, built frontend at /, API docs at /docs
uv run val-scout openapi       # regenerate contract/openapi.json after API changes
uv run pytest                  # unit and integration
uv run pytest -m e2e           # the real server over HTTP
uv run prek install            # once
uv run prek run --all-files    # lint and format
```

### Frontend

React app in `frontend/` (Vite, TanStack Router and Query, Tailwind). It calls the API through the dev server's `/api` proxy to port 8200, so start `uv run val-scout serve` first. Run from `frontend/`:

```text
npm ci                         # install
npm run api                    # regenerate src/api/generated.ts from contract/openapi.json after API changes
npm run dev                    # http://localhost:5173, the API proxied from port 8200
npm run build                  # typecheck (tsc -b) and production build into dist/
npm run lint                   # oxlint
npm test                       # vitest unit tests
npm run e2e                    # Playwright over the running app, see below
npm run e2e:visual             # screenshot comparison against e2e-baseline/
```

The e2e tests start no servers. Run the API and the dev server on port 5174 first, and point Playwright at your Chrome:

```text
uv run val-scout serve                 # repo root
npm run dev -- --port 5174             # frontend/
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" npm run e2e   # default: /usr/bin/google-chrome-stable
```

CI runs prek, `uv run pytest -m "not e2e"` (unit and integration), the contract check and the frontend checks (`npm run lint`, `npm run build`, `npm test` on Node 24); both e2e suites run locally. A fresh clone runs `ingest`, then `export`, then `serve`: the app database is built from GRID data and never committed.

Logos stay out of git, so locally they live in a folder outside the repo that stands in for the Railway volume: `VAL_SCOUT_LOGOS=../app-volumes/val/logos uv run val-scout serve` (`../app-volumes/val/logos` beside the repo; on Railway it stays `/data/logos`). One folder per app, because Railway volumes belong to one service.

## Environment

| Variable | Default | Meaning |
| -- | -- | -- |
| `STL_DATA_DIR` | `../stl-hackathon-2026-grid-starter` | GRID data repo (read only) |
| `GRID_OA_DIR` | `../grid-open-access` | Where `open-access sync` downloads GRID Open Access data (this app uses its `val` folder); never in git |
| `VAL_SCOUT_KEY` | unset | Your own GRID Open Access key, for `open-access sync` only; read from the environment, never from a file |
| `VAL_SCOUT_SOURCES` | `grid` | The build-database sources `evaluate` and `export` read, comma-separated (`grid`, `open_access`); `ingest` adds the Open Access states when the folder exists |
| `VAL_SCOUT_SINCE` | `2025-01-01` | First day `evaluate` and `export` read (`YYYY-MM-DD`); earlier games are not read at all. Empty: no limit |
| `VAL_SCOUT_PAGE_EVENTS` | VCT Americas, EMEA, Pacific, CN, Masters, Champions | League names (the part of `games.event` before `-`, comma-separated) whose teams get team pages, plus every team that played Cloud9 in the games read. All games still count for league figures and the tests. Empty: every team |
| `VAL_SCOUT_QUICK` | unset | `1`: `since` is 1 January of this year and the page events are VCT Americas and the internationals, for daily work |
| `VAL_SCOUT_APP_DB` | `backend/data/app.duckdb` | The app database the API reads, written by `export` (relative to the working directory); `serve --data` overrides it |
| `VAL_SCOUT_LOGOS` | `logos/` beside the app database | Folder of team logos (`<slug>.png`, `<slug>.dark.png`), served at `/logos`; never in git |
| `VAL_SCOUT_PASSWORD` | unset | Password gate (HTTP Basic, any user name) on every route |
| `VAL_SCOUT_CORS_ORIGINS` | unset | Comma list of browser origins allowed to call the API; unset: localhost, 127.0.0.1 and `file://` pages only |
| `VAL_SCOUT_RATE_LIMIT` | `1200` | Requests a minute per client before 429, counted per replica |
| `VAL_SCOUT_CLIENT_IP_HEADER` | unset (`x-real-ip` in the image) | The proxy header that names the client; unset: the socket peer, forwarded headers ignored |
| `E2E_BASE_URL` | `http://localhost:5174` | The running frontend the Playwright tests open |
| `CHROME` | `/usr/bin/google-chrome-stable` | Chrome the Playwright tests launch |

## One data path

The API reads only `backend/data/app.duckdb`, written by `val-scout export` and checked by its leak scan (no GRID IDs, games, rounds, dates or evidence lists; team x map x event units of fewer than 2 maps left out of every level; 500 cm map cells with at least 8 samples), the same locally and on Railway; `val-scout serve` refuses to start without it. Teams are slugs (`cloud9`) and players handles. Filters are `window` (`all`, a season such as `2025`, or an event slug listed by `/api/teams/{team}/filters`), `map`, and `opponent` for the matchup and the sheet. Map views are counted cells, never single positions.

### Deploy the demo

CI has no GRID data and deploys nothing: hosting is Railway, set up and deployed by hand, the data from a machine that has it:

1. `uv run val-scout ingest` and `uv run val-scout export`; the export fails if its leak scan finds anything and leaves the previous `backend/data/app.duckdb` as it was, so check its exit code before you upload.
1. Check it locally: `uv run val-scout serve`.
1. Railway, once per app, by hand: create the project, `railway login`, `railway link`, then `npm install` and `railway config apply` (`.railway/railway.ts`: the `roundbook` service from the `Dockerfile`, a volume at `/data`, Amsterdam, health check, restart policy, no sleep, 1 vCPU and 1 GB at most). In the dashboard generate a domain and set `VAL_SCOUT_PASSWORD`. Code goes up with `railway up`. No GitHub workflow deploys or calls Railway; deploys are manual.
1. Data (manual script, never run by CI): `deploy/railway-data.sh roundbook` uploads `backend/data/app.duckdb` and the logos in `backend/data/logos/` to the volume and restarts the service. GitHub never sees the file; until the first upload the container waits. The password gate lets `/api/health` through. The rate limit counts per replica and per client from Railway's `X-Real-IP` header (`VAL_SCOUT_CLIENT_IP_HEADER`, set in the image).

`backend/data/` never goes into git.

## Data rule

GRID data is licensed for this hackathon only. Never commit it, or anything built from it: `.cache/`, `backend/data/`, CSV and `.zst` files are git-ignored. Results, statistics and charts may appear in the hosted demo, single-match counts included; GRID files, raw event data and GRID IDs never.

## Team logos and countries

No team gave us permission to copy its logo, so no logo is in git. The host keeps them in a folder beside the app database (`VAL_SCOUT_LOGOS`, on Railway `/data/logos`), and the API serves them at `/logos`; `/api/teams` names each team's `logo` and `logo_dark`, null when it has none, and the app then shows the team's badge in its colour. A team that asks gets its logo removed.

Team names, tags, countries, areas and badge colours are facts from Liquipedia and Logopedia (the colour of a team added later is read from its logo) under CC BY-SA 3.0 (tags and most player countries from vlr.gg), committed in `backend/src/val_scout/data/` (`teams.json`, `players.json`; snapshots, refetched by hand). Teams and players share one shape: `country` (ISO code, for the flag) and `region` (where they are from, for filters). `/api/teams` serves each team's `tag`, `country`, `region`, `colour` and `ink`; `/api/players` each player's `country` and `region` with the source. Russia and Belarus are never shown.

## Third-party content

The MIT licence covers our code only; these files keep their owners' terms.

- Match data: provided by GRID, licensed for this hackathon only: the starter data and the Riot Games Open Access data each developer downloads with their own key (`open-access sync`). Never in this repository; the app shows only statistics built from it.
- Riot Games: agent, ability, weapon and map images from the VALORANT Public Content Catalog, which Riot publishes as free to use.
- Team names and logos: trademarks of their owners, shown only to identify teams in match statistics. No licence was granted to us.
- `backend/src/val_scout/data/teams.json`, `players.json`: Liquipedia and Logopedia, CC BY-SA 3.0, not MIT.
- Flags: flag-icons (MIT, `frontend/public/flags/LICENSE`); region flags from Liquipedia Commons, public domain (the Americas flag: Free Art License).

A free, non-commercial hackathon project (Cloud9 x JetBrains Hackathon 2026), not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Issues

Report problems and ideas in [GitHub issues](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/issues/new/choose). Pick a form: **Bug**, **Data problem**, **Player request** (a player asks to correct or remove their data) or **Idea**. The issues page is public, so leave out private details.

| Label | Meaning |
| -- | -- |
| `bug` | Something does not work as it should |
| `data` | Wrong or missing matches, teams, players or numbers |
| `player request` | A player asks to correct or remove their data |
| `feature` | A new feature or an idea for one |
| `design` | Look, layout, themes, logos |
| `accessibility` | Text size, contrast, keyboard, screen readers, motion |
| `performance` | Slow pages, heavy loads, memory |
| `mcp` | The MCP server for AI assistants |
| `area: backend`, `area: frontend` | Which part of the code |
| `documentation`, `question` | Docs and questions |
| `good first issue`, `help wanted` | Good places to help |
| `duplicate`, `wontfix` | Closed without a change |

Reference an issue in a commit message (`fix(api): ... (#12)`) to link the two; `Fixes #12` in a pull request closes it on merge.

## Riot legal notice

val-scout is not endorsed by Riot Games; VALORANT is a trademark of Riot Games, Inc. Agent, ability, weapon and map images come from Riot's VALORANT Public Content Catalog; no Riot logos are used. The app's footer shows this notice.
