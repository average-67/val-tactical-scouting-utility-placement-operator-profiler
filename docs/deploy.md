# Run and deploy

The same four services run on a laptop and on Railway. What they do is in [architecture.md](architecture.md).

## On a laptop

You need Docker (or Podman) with Compose.

| Command | What you get |
| -- | -- |
| `docker compose up` | the app on http://localhost:8200; a saved file in `backend/src` or `frontend/src` shows at once |
| `docker compose -f compose.yaml up --build` | the images as they run in production |
| `docker compose run --rm grid_loader` | one nightly load, with your GRID key in `VAL_SCOUT_KEY` |
| `docker compose down` | stops it; the data stays. Add `--volumes` to delete it |

The database starts empty and the pages say so. Fill it in one of two ways:

- **From the hackathon's files:** `DATABASE_URL=postgresql://vantage@127.0.0.1:5434/vantage-db uv run grid-loader load`. It reads `STL_DATA_DIR` (default `../stl-hackathon-2026-grid-starter`) and `GRID_OA_DIR` (default `../grid-open-access`) and takes about 14 minutes. Then `uv run val-scout evaluate` fills the Accuracy page.
- **From a database that has the data:** `scripts/copy-data.sh <its address>`, a minute.

To work without Docker, start a PostgreSQL 18, then `uv run python -m vantage_database`, `uv run val-scout serve --reload` and `npm run dev` in `frontend/`.

## Settings

A laptop needs none of these. On Railway they are variables of the service.

| Service | Variable | Default | Meaning |
| -- | -- | -- | -- |
| all but frontend | `DATABASE_URL` | the database of `compose.yaml` | address of PostgreSQL |
| backend | `VAL_SCOUT_LOGOS_URL` | unset: badges | where the team logos are |
| backend | `VAL_SCOUT_PASSWORD` | unset: open | password for the whole app except `/api/health` (HTTP Basic, any user name); ten wrong ones block an address for a minute |
| backend | `VAL_SCOUT_RATE_LIMIT` | `1200` | API requests per minute per client |
| backend | `VAL_SCOUT_CLIENT_IP_HEADER` | unset; `x-real-ip` in the image | proxy header that names the client |
| backend | `VAL_SCOUT_CORS_ORIGINS` | unset | other browser origins that may call the API |
| frontend | `API_ADDRESS` | `localhost:8200` | where Caddy sends `/api` |
| grid_loader | `VAL_SCOUT_KEY` | unset | GRID Open Access key: a sealed variable, entered by its owner |

## On Railway

One project holds both apps. Each app has three services beside the shared PostgreSQL server, where it has a database and a user of its own.

|  | frontend | backend | grid loader |
| -- | -- | -- | -- |
| Dockerfile | `frontend/Dockerfile` | `backend/Dockerfile` | `grid_loader/Dockerfile` |
| Built when these change | `frontend/**` | `backend/**`, `database/**` | `grid_loader/**`, `database/**` |
| Address | public | private | none |
| Before a release |  | `python -m vantage_database` |  |
| Health check | `/` | `/api/health` |  |
| Runs | always | always | 08:30 UTC, then stops |

`pyproject.toml` and `uv.lock` rebuild the two Python services as well. 08:30 UTC is 00:30 in California in winter and 01:30 in summer.

- A push to the branch builds and releases only the services whose files changed. A release that fails its health check never replaces the running one.
- A migration runs before the new API starts. If it fails, the old API keeps running on the old tables.
- The loader never restarts by itself. If a night fails, the next one starts from the same moment.
- See the runs: `railway cron list`, and `data_loading.load_logs` in the database. Start one now: `railway cron run`.
- Keep credits on the Railway account until judging ends.

## Pictures

Team logos and flags are on a small assets server and never in this repository. Agent, ability, weapon and map pictures are Riot's public VALORANT catalog, kept in `frontend/public/val`. A team without a logo gets a badge with its tag.

## GRID Open Access

Results, agents, vetoes and final numbers of many more games, without the timeline.

1. Register at `riot.grid.gg/register` (one account per person). Never put the key in a file, a log or a prompt. On Railway it is only a sealed variable, and its owner enters it.
1. The nightly load asks for the matches of the teams in the hackathon's data that changed since the last good load.
1. A match that is also in the hackathon's files keeps the version with the timeline.

GRID's terms for this source:

- No raw or bulk form leaves our own private database (5.2).
- AI tools may process it only on a business or enterprise plan with no training rights (8.2).
- No model is fitted or evaluated on it without GRID's written approval (8.3). `evaluate` reads games with a timeline only.
- Where the app shows it: "Official Riot Esports Data powered by GRID" with GRID's logo, and a line that the product is not endorsed or sponsored by Riot Games or GRID.
- Delete the data when access ends.
