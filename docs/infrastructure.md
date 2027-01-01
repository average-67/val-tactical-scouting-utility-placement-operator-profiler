# Infrastructure

The same four services run on a laptop and in the cloud, from the same images. What they do is in [architecture.md](architecture.md).

## On a laptop

You need Docker (or Podman) with Compose, and [uv](https://docs.astral.sh/uv/) to load the data.

```sh
docker compose up        # starts the database, the API and the pages
scripts/load-data.sh     # in a second terminal: fills the database
```

Then open http://localhost:8200. The data shows within five minutes after the load, when the API looks for it; `docker compose restart backend` is faster.

```mermaid
flowchart LR
  folders(["Two folders with<br/>GRID's files"])
  script["scripts/load-data.sh<br/>writes the difference"]
  subgraph compose [docker compose up]
    db[("postgres<br/>keeps the data")]
    migrate["migrate<br/>makes the tables, stops"]
    backend["backend"]
    frontend["frontend<br/>localhost:8200"]
  end
  folders --> script --> db
  migrate --> db
  db --> backend --> frontend
```

The data stays in a Docker volume, so it is loaded once. `load-data.sh` also saves it into `vantage-db.dump`, and fills an empty database from that file. There are three ways to fill it:

| Way | When |
| -- | -- |
| `scripts/load-data.sh` | the first time, and after new files. The first load takes 15 to 25 minutes; later ones write only what is new |
| `docker compose run --rm grid_loader` | to fetch the newest matches from GRID, with your key in `GRID_KEY`. The database must have been filled once |
| `scripts/copy-data.sh <address>` | to copy a database that has everything already, in about a minute. It replaces the local one |

What the scripts do, step by step, is in [scripts/README.md](../scripts/README.md). Where the files must be, and what a load does with them, is in [data-pipeline.md](data-pipeline.md).

| Command | What you get |
| -- | -- |
| `docker compose up` | live reload: a saved file in `backend/src` or `frontend/src` shows at once |
| `docker compose -f compose.yaml up --build` | the images as they run in the cloud |
| `docker compose down` | stops it; the data stays. Add `--volumes` to delete it |

To work without Docker, start a PostgreSQL 18 and set `DATABASE_URL`. Then run `uv run python -m vantage_database`, `uv run val-scout serve --reload`, and `npm run dev` in `frontend/`.

## Images

| Image | Built from | Holds |
| -- | -- | -- |
| backend | [backend/Dockerfile](../backend/Dockerfile) | Python, the API and the migrations |
| grid loader | [grid_loader/Dockerfile](../grid_loader/Dockerfile) | Python, the loader and the migrations |
| frontend | [frontend/Dockerfile](../frontend/Dockerfile) | Caddy and the built pages, no Node |

None of them runs as root, and none holds data or secrets: [.dockerignore](../.dockerignore) lets in only the files an image needs.

## Settings

A laptop needs none of these. In the cloud they are variables of the service.

| Service | Variable | Default | Meaning |
| -- | -- | -- | -- |
| all but frontend | `DATABASE_URL` | the database of `compose.yaml` | address of PostgreSQL |
| backend | `ASSETS_URL` | unset: badges | the server with our pictures |
| backend | `RATE_LIMIT` | `1200` | API requests per minute per client |
| backend | `CLIENT_IP_HEADER` | unset; `x-real-ip` in the image | proxy header that names the client |
| frontend | `API_ADDRESS` | `localhost:8200` | where Caddy sends `/api` |
| grid_loader | `GRID_KEY` | unset | the GRID Open Access key |

## In the cloud: Railway

One Railway project holds both apps. Each app has three services beside a shared PostgreSQL server, where it has a database and a user of its own.

|  | frontend | backend | grid loader |
| -- | -- | -- | -- |
| Settings file | `/frontend/railway.json` | `/backend/railway.json` | `/grid_loader/railway.json` |
| Dockerfile | `frontend/Dockerfile` | `backend/Dockerfile` | `grid_loader/Dockerfile` |
| Built when these change | `frontend/**` | `backend/**`, `database/**` | `grid_loader/**`, `database/**` |
| Address | public | private | none |
| Before a release |  | `python -m vantage_database` |  |
| Health check | `/` | `/api/health` |  |
| Runs | always | always | 08:30 UTC, then stops |

`pyproject.toml` and `uv.lock` rebuild the two Python services as well. 08:30 UTC is 00:30 in California in winter and 01:30 in summer.

Everything in this table is in the settings file of the service, so a new service needs only three things: this repository, the path of its settings file, and its variables.

| Service | Variables |
| -- | -- |
| frontend | `PORT=8080`, `API_ADDRESS`: the private address of the backend, with its port |
| backend | `PORT=8200`, `DATABASE_URL`, `ASSETS_URL` |
| grid loader | `DATABASE_URL`, `GRID_KEY` (sealed) |

Only the frontend gets a public address. The database has none: turn its public TCP proxy off once the data is copied.

- A push builds and releases only the services whose files changed. A release that fails its health check never replaces the running one.
- A migration runs before the new API starts. If it fails, the old API keeps running on the old tables.
- When a release adds or changes a test of our calls, run `uv run val-scout evaluate` from the new code on that database first. Until then, the Accuracy page has no row for a new test.
- The loader never restarts by itself. If a night fails, the next one starts from the same moment. `data_loading.load_logs` in the database has every run.

## CI

[ci.yml](../.github/workflows/ci.yml) runs on every pull request:

| Job | Checks |
| -- | -- |
| checks | format, lint and types of all files; no GRID files, no secrets; the title of the pull request |
| backend-test | all Python tests on a fresh PostgreSQL 18, and that the contract fits the code |
| frontend-test | lint, format, build and unit tests |

[Qodana](../.github/workflows/code_quality.yml) runs PyCharm's inspections over the Python code, with the free community linter, so it needs no account and no token. The same checks run on a laptop as commit hooks, from [prek.toml](../prek.toml). Nothing is committed to `main` directly.

## Pictures

Team logos and flags are on a small assets server and never in this repository. Agent, ability, weapon and map pictures are from Riot's public VALORANT catalog, and the ones we use are in [frontend/public/val](../frontend/public/val/SOURCE.md). A team without a logo gets a badge with its tag.

Nobody has to download them: a browser asks for each picture when a page shows it, also when the app runs on a laptop. Without the internet, or without the assets server, teams get badges; the rest still works.
