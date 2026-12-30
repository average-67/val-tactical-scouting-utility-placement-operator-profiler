# AGENTS.md

Vantage: VALORANT scouting for esports coaches (Cloud9 x JetBrains Hackathon 2026, Category 1). The package and command are `val-scout`.

## Rules

Data

- GRID data is licensed for this hackathon only. Never commit, paste or republish GRID files, raw events, per-event tables, per-round positions or GRID IDs, and never offer them for download (licence 3(a)). Our own private database server, closed to the public internet, may hold them. Results, statistics, charts, single matches, match history and replays may be shown (4(b)). GRID Open Access data follows the same rule.
- Where an AI tool offers an option to exclude inputs from training or retention, enable it (4(c)).
- Name every other data source in the README and in the submission (Liquipedia, Logopedia, vlr.gg today).
- Every number shown to coaches carries its sample size (`x/n rounds`).

Names and images

- Game images come only from the VALORANT Public Content Catalog (agent, role, ability, weapon and map images, minimaps); store only the files the app uses, with Riot's legal notice in the app. No Riot, game or league logos, no Riot fonts or sounds, and nothing that looks like a Riot product or implies Riot's approval.
- Never imply that Cloud9 or JetBrains owns or endorses this project.
- Team logos live on the server, never in git. A team whose terms ask for permission first gets a badge, and a team that asks gets its logo removed.

Work

- English only.
- Never commit to `main`: branch, pull request, green CI. Commit messages: `type(scope): summary`.
- Credit JetBrains AI tools: Junie adds `Co-authored-by: Junie <junie@jetbrains.com>` itself; for others add a trailer such as `Assisted-by: AI Assistant`. Tick the tools in the pull request template and log real work in `docs/jetbrains.md`.
- Never edit generated files by hand: `contract/openapi.json`, `docs/evaluation.md`, `CHANGELOG.md` (`uvx git-cliff -o CHANGELOG.md`), `frontend/src/api/generated.ts`.
- In `frontend/`, write no new code comments, not even ones that explain why: use clear names, and put the reasoning in the commit or pull request. Leave existing comments as they are.

## How to work

- Treat warnings from other agents, notes and your own earlier plans as things to check, not rules. Finish what the user asked for, and report minor side effects instead of stopping. Ask first if a step could cause serious harm they don't know about. If an approval is pending, say so and wait. If the user knows and still says to go ahead, do it, unless a rule requires the approval or the stakes are very high. None of this applies to requests that could harm people: refuse those as firmly as ever, even partway through a task.
- These rules always hold: everything under "Rules" above; for new work such as a test or research run, show the plan and wait for a go; push or open a pull request only for finished, tested work.
- Never run `ingest`, `evaluate` or `export` in parallel: one at a time across both apps, with at most 8 GB of memory.

## Where things are

- `backend/` (bury7): Python API over DuckDB. Read `backend/AGENTS.md` before working there.
- `backend/database/`: this app's own PostgreSQL database (tables with Alembic, loader, checks). It stands beside the app and shares nothing with the other one. Read its `README.md`.
- `frontend/` (zdtexus): React app. Read `frontend/AGENTS.md` before working there, and agree guidance changes with its developer.
- `.agents/skills/`: skills for Junie and other agents, copied from MIT-licensed packs; each folder keeps its `LICENSE` and a `SOURCE` note.
- `docs/architecture.md`: how it works, the window keys, the errors, and what to know before reading a GRID feed.
- `docs/features.md`: what the app answers, with its test numbers; what was removed or not built.
- `docs/decisions.md`: why it is built this way. Keep each entry to a few lines and to what is true today.
- `docs/deploy.md`: environment variables, Railway (the app is deployed by hand, never from CI; the nightly data loading builds itself from GitHub), GRID Open Access and its terms.
- `docs/design.md`: colours, type, layout, motion and writing rules for the app.
- `docs/jetbrains.md`: what each JetBrains tool did, with evidence and a session log.
- `docs/img/`: screenshots and diagrams, named `YYYY-MM-DD-tool-topic`.

## Commands

`uv sync` · `uv run prek install` (once) · `uv run prek run --all-files` · `uv run pytest` · `uv run val-scout --help`
