# Vantage

**Know where the trap is before you walk into it.** Vantage forecasts what the next VALORANT team will do, from that team's own earlier maps: which maps it bans and picks, where it sets its utility, and how it plays the Operator.

- **It opens on the answer.** Cloud9 against G2 Esports: one sentence, three calls, and the rounds behind each of them.
- **You can try to beat it.** Take a past series, call each map ban and pick before you see it, and compare your score with ours.
- **You can look for their traps.** Mark the map where you expect one, then see the three spots they use most.

On maps a team had played before, we named the agent each player took in 75% of cases (3,702/4,916). The agent they had taken most on that map got 59% (2,924/4,916).

![Look for their traps: your mark, then the spots they use](docs/img/2026-12-31-vantage-forecast.png)

Built for the Cloud9 x JetBrains Hackathon 2026, Category 1. Its sister app for League of Legends is [Lookout](https://github.com/average-67/lookout).

## What it answers

- **Where will their utility land?** The spots a team uses again and again, per map, side and agent, drawn on the map.
- **Who holds the Operator, and when?** On which buys, on which agent, where it stands and how early it pushes.
- **Which maps will they ban and pick?** Their veto record and a suggested order for ours.
- **What do they do round after round?** Pace, trades, plants, buys and pistols beside the league.
- **What happened in that round?** Every match with its veto and score; where GRID sent round detail, also what both teams bought and the round played back on the map.
- **How much can I trust this?** Every number shows the rounds or maps behind it. The Accuracy page shows how often each call came true on later games, beside a plain guess.

![One round on the map, with what both teams bought](docs/img/2026-12-31-vantage-round.png)

The last step is a one-page match report to print or share.

![The report on one opponent](docs/img/2026-12-31-vantage-report.png)

## How it works

A small loader asks GRID every night what changed and writes it into PostgreSQL. A FastAPI service counts, a React app shows. One rule keeps the numbers honest: a table holds what GRID sends, once, and everything we count is a view or a function over it.

[docs/architecture.md](docs/architecture.md) has the services, the database and how to add a number to a page.

| Folder | What it is |
| -- | -- |
| [frontend/](frontend/README.md) | the pages: React, TypeScript, Tailwind |
| [backend/](backend/README.md) | the API: Python, FastAPI |
| [grid_loader/](grid_loader/README.md) | the nightly load from GRID |
| [database/](database/README.md) | tables, views, checks, migrations |
| [e2e/](e2e) | browser tests of the running app |

## Run it

You need Docker with Compose, and a copy of the hackathon's [GRID starter data](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) next to this folder.

```sh
docker compose up          # http://localhost:8200, API docs at http://localhost:8200/api/docs
```

The database starts empty. With [uv](https://docs.astral.sh/uv/) installed, fill it once from the starter data, in about 14 minutes:

```sh
export DATABASE_URL=postgresql://vantage@127.0.0.1:5434/vantage-db
uv run grid-loader load
uv run val-scout evaluate
```

A change in `backend/src` or `frontend/src` shows at once. Settings and deployment are in [docs/deploy.md](docs/deploy.md).

## Check it

```sh
uv run prek run --all-files            # format, lint, types
uv run pytest                          # Python tests, on a throwaway PostgreSQL
npm --prefix frontend test             # frontend tests
npm --prefix e2e ci && npm --prefix e2e test   # a browser against the running app
```

## Docs

| Read | For |
| -- | -- |
| [AI_SHOWCASE.md](AI_SHOWCASE.md) | how AI agents and JetBrains tools built this |
| [docs/features.md](docs/features.md) | what the app answers, and how well each answer held up |
| [docs/architecture.md](docs/architecture.md) | the services, the database, the API |
| [docs/design.md](docs/design.md) | colours, type, layout, motion, wording |
| [docs/deploy.md](docs/deploy.md) | running it, settings, Railway, GRID Open Access |
| [docs/decisions.md](docs/decisions.md) | why it is built this way |
| [docs/evaluation.md](docs/evaluation.md) | test results (generated) |
| [docs/jetbrains.md](docs/jetbrains.md) | the log of tool sessions |

## Problems and ideas

Open a [GitHub issue](https://github.com/average-67/vantage/issues/new). Players can ask there to correct or remove their data. The page is public, so leave out private details; the app's Privacy page has our email addresses.

## Data and credits

The MIT licence covers our code only.

- **Match data:** GRID's starter data for this hackathon and [GRID Open Access](docs/deploy.md#grid-open-access), an extra source of results, comps and vetoes. Neither is ever in this repository; the app shows results and statistics built from them. Official Riot Esports Data powered by GRID.
- **Agent, ability, weapon and map images:** Riot's VALORANT Public Content Catalog, which Riot publishes as free to use.
- **Team and player facts:** Liquipedia and Logopedia, CC BY-SA 3.0, with tags and most player countries from vlr.gg (`grid_loader/src/grid_loader/data/`).
- **Team names and logos:** trademarks of their owners, shown only to identify teams. No team gave us a licence. Logos are not in git, a team whose terms ask for permission first gets a badge instead, and a team that asks gets its logo removed.
- **Flags:** [flag-icons](https://github.com/lipis/flag-icons) (MIT); region flags from Liquipedia Commons.
- **Libraries and fonts in the app:** their licences are at `/licences.txt` and `/licences-fonts.txt`.

A free, non-commercial hackathon project, not affiliated with or endorsed by any team, league, Riot Games, GRID, Cloud9 or JetBrains.

## Riot legal notice

Vantage is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
