# Vantage

**Know where the trap is before you walk into it.** Vantage forecasts what the next VALORANT team will do, from that team's own earlier maps: which maps it bans and picks, where it sets its utility, and how it plays the Operator.

- **It opens on the answer.** Cloud9 against G2 Esports: one sentence, three calls, and the rounds behind each of them.
- **You can try to beat it.** Take a past series, call each map ban and pick before you see it, and compare your score with ours.
- **You can look for their traps.** Mark the map where you expect one, then see the three spots they use most.

On later series, our one map for a team's first ban was right in 59% of cases (174/297), and it was among our three maps in 86% (256/297). The map all teams ban first most often got 14% (41/297).

![Look for their traps: your mark, then the spots they use](docs/img/2026-12-28-vantage-forecast.png)

Built for the Cloud9 x JetBrains Hackathon 2026, Category 1. Its sister app for League of Legends is [Lookout](https://github.com/average-67/lookout).

## What it answers

- **Where will their utility land?** The spots a team uses again and again, per map, side and agent, drawn on the map.
- **Who holds the Operator, and when?** On which buys, on which agent, where it stands and how early it pushes.
- **Which maps will they ban and pick?** Their veto record and a suggested order for ours.
- **What do they do round after round?** Pace, trades, plants, buys and pistols beside the league.
- **How much can I trust this?** Every number shows the rounds or maps behind it. The Accuracy page shows how often each call came true on later games, beside a plain guess.

The last step is a one-page match report to print or share. An AI assistant can ask the same questions over [MCP](docs/architecture.md#mcp-server).

![The report on one opponent](docs/img/2026-12-27-vantage-report.png)

## Run it

You need Python 3.14, [uv](https://docs.astral.sh/uv/), Node 24, and the hackathon's [GRID starter data](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) next to this folder (or set `STL_DATA_DIR`).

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

Open a [GitHub issue](https://github.com/average-67/vantage/issues/new/choose) and pick a form. Players can ask there to correct or remove their data. The page is public, so leave out private details; the app's Privacy page has our email addresses.

## Data and credits

The MIT licence covers our code only.

- **Match data:** GRID's starter data for this hackathon and [GRID Open Access](docs/deploy.md#grid-open-access), an extra source of results, comps and vetoes. Neither is ever in this repository; the app shows results and statistics built from them. Official Riot Esports Data powered by GRID.
- **Agent, ability, weapon and map images:** Riot's VALORANT Public Content Catalog, which Riot publishes as free to use.
- **Team and player facts:** Liquipedia and Logopedia, CC BY-SA 3.0, with tags and most player countries from vlr.gg (`backend/src/val_scout/data/`).
- **Team names and logos:** trademarks of their owners, shown only to identify teams. No team gave us a licence. Logos are not in git, a team whose terms ask for permission first gets a badge instead, and a team that asks gets its logo removed.
- **Flags:** flag-icons (MIT, `frontend/public/flags/LICENSE`); region flags from Liquipedia Commons, public domain (the Americas flag: Free Art License).
- **Libraries and fonts in the app:** their licences are at `/licences.txt` and `/licences-fonts.txt`.

A free, non-commercial hackathon project, not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

Vantage is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
