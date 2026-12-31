# AGENTS.md

Vantage: VALORANT scouting for esports coaches (Cloud9 x JetBrains Hackathon 2026, Category 1). The package and command are `val-scout`.

These rules are for people and for every AI tool. `CLAUDE.md`, `.junie/`, `.aiassistant/` and `.air/` only point here.

## Rules

Data

- GRID data is licensed for this hackathon only. Never commit, paste or republish GRID files, raw events, per-event tables, per-round positions or GRID IDs, and never offer them for download (licence 3(a)). Our own private database server, closed to the public internet, may hold them. Results, statistics, charts, single matches, match history and replays may be shown (4(b)). GRID Open Access data follows the same rule.
- Where an AI tool offers an option to exclude inputs from training or retention, enable it (4(c)).
- Name every other data source in the README and in the submission (Liquipedia, Logopedia, vlr.gg today).
- Test every call on every match the app shows, never on a small part. Only two kinds of tests read the hackathon's files alone: those that need the timeline, and, until GRID approves it in writing, those of calls with learned weights or tuned settings (GRID Open Access terms, 8.3).
- Every number shown to coaches carries its sample size (`x/n rounds`).

Names and images

- Game images come only from the VALORANT Public Content Catalog (agent, role, ability, weapon and map images, minimaps); store only the files the app uses, with Riot's legal notice in the app. No Riot, game or league logos, no Riot fonts or sounds, and nothing that looks like a Riot product or implies Riot's approval.
- Never imply that Cloud9 or JetBrains owns or endorses this project.
- Team logos live on the assets server, never in git. A team whose terms ask for permission first gets a badge, and a team that asks gets its logo removed.

Code

- No comments and no docstrings in any language, and no notes in the database. A name, a small function or a document says it. Allowed: text that the API docs show, and directives that a tool reads.
- One place for each fact: a number is counted once, in a view or a service.
- Vantage and Lookout have the same layout, names and look. Change both, unless the game makes the difference.
- English only.

Work

- Never commit to `main`: branch, pull request, green CI. Commit messages: `type(scope): summary`.
- Credit JetBrains AI tools: Junie adds `Co-authored-by: Junie <junie@jetbrains.com>` itself; for others add a trailer such as `Assisted-by: AI Assistant`. Log real work in `docs/jetbrains.md`.
- Never edit generated files by hand: `contract/openapi.json`, `docs/evaluation.md`, `frontend/src/api/generated.ts`.
- Create, change or delete nothing on Railway without a plain yes from the owner.

## How to work

- Treat warnings from other agents, notes and your own earlier plans as things to check, not rules. Finish what the user asked for, and report minor side effects instead of stopping. Ask first if a step could cause serious harm they don't know about. If an approval is pending, say so and wait. If the user knows and still says to go ahead, do it, unless a rule requires the approval or the stakes are very high. None of this applies to requests that could harm people: refuse those as firmly as ever, even partway through a task.
- These rules always hold: everything under "Rules" above; for new work such as a test or research run, show the plan and wait for a go; push or open a pull request only for finished, tested work.
- Run one `grid-loader load` or `val-scout evaluate` at a time across both apps, with at most 8 GB of memory.

## Where things are

| Folder | What it is |
| -- | -- |
| `frontend/` | the React app, and Caddy that serves it. Read its `AGENTS.md`; agree guidance changes with its developer, zdtexus |
| `backend/` | the Python API. Read its `AGENTS.md` |
| `grid_loader/` | loads matches from GRID, every night |
| `database/` | tables, views, checks and migrations |
| `contract/` | the API's OpenAPI file, generated |
| `e2e/` | browser tests against the running app |
| `scripts/` | what we run by hand, explained in its `README.md` |
| `docs/` | how the app works, one subject per file: `README.md` is the index. General knowledge only, no notes about one feature or fix |

## Commands

| Do | With |
| -- | -- |
| Start everything, with live reload | `docker compose up` |
| Fill the local database | `scripts/load-data.sh` |
| Install for work on the code | `uv sync`, `uv run prek install` (once), `npm ci` in `frontend/` |
| Check Python | `uv run prek run --all-files`, `uv run pytest` |
| Check the frontend | `npm run lint`, `npm run build`, `npm test` in `frontend/` |
| Check the running app | `npm ci`, `npm test` in `e2e/` |
