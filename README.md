# val-tactical-scouting-utility-placement-operator-profiler

VALORANT scouting for Cloud9 coaches (Cloud9 x JetBrains Hackathon 2026, Category 1): where a team places its utility, how it plays the Operator, and what to expect in the veto. Every number shows the rounds or maps behind it. The app is called Vantage.

## Run it

You need Python 3.14, [uv](https://docs.astral.sh/uv/), Node 24, and the GRID data repo next to this one (`../stl-hackathon-2026-grid-starter`, or set `STL_DATA_DIR`).

```sh
uv sync
npm --prefix frontend ci && npm --prefix frontend run build
uv run val-scout ingest   # GRID files to .cache/build.duckdb
uv run val-scout export   # results to backend/data/app.duckdb, leak-scanned
uv run val-scout serve    # http://127.0.0.1:8200, API docs at /docs
```

For frontend work, keep `serve` running and start `npm run dev` in `frontend/`.

## Check it

```sh
uv run prek install            # once
uv run prek run --all-files    # lint and format
uv run pytest                  # unit and integration tests
uv run pytest -m e2e           # the real server over HTTP
uv run val-scout openapi       # after an API change
uv run val-scout evaluate      # rewrites docs/evaluation.md
```

The browser tests need `serve`, Google Chrome and `npm run dev -- --port 5174`; then run `npm run e2e` in `frontend/`.

## Docs

| Read | For |
| -- | -- |
| [AI_SHOWCASE.md](AI_SHOWCASE.md) | how AI agents and JetBrains tools built this |
| [docs/features.md](docs/features.md) | what the app answers, and how well each answer held up |
| [docs/architecture.md](docs/architecture.md) | how it works |
| [docs/design.md](docs/design.md) | colours, type, layout, motion, wording |
| [docs/deploy.md](docs/deploy.md) | settings, Railway, GRID Open Access |
| [docs/decisions.md](docs/decisions.md) | why it is built this way |
| [docs/evaluation.md](docs/evaluation.md) | test results (generated) |
| [docs/jetbrains.md](docs/jetbrains.md) | the log of tool sessions |

## Problems and ideas

Open a [GitHub issue](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/issues/new/choose) and pick a form. Players can ask there to correct or remove their data. The page is public, so leave out private details; the app's Privacy page has our email addresses.

## Data and credits

The MIT licence covers our code only.

- **Match data:** GRID, licensed for this hackathon only. It is never in this repository; the app shows results and statistics built from it.
- **Agent, ability, weapon and map images:** Riot's VALORANT Public Content Catalog, which Riot publishes as free to use.
- **Team and player facts:** Liquipedia and Logopedia, CC BY-SA 3.0, with tags and most player countries from vlr.gg (`backend/src/val_scout/data/`).
- **Team names and logos:** trademarks of their owners, shown only to identify teams. No team gave us a licence. Logos are not in git, a team whose terms ask for permission first gets a badge instead, and a team that asks gets its logo removed.
- **Flags:** flag-icons (MIT, `frontend/public/flags/LICENSE`); region flags from Liquipedia Commons, public domain (the Americas flag: Free Art License).

A free, non-commercial hackathon project, not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

val-scout is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
