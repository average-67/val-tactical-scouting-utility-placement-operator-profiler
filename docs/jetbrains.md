# JetBrains tools

How we used JetBrains tools, with evidence. The Tools table becomes the Tooling Explanation on Devpost; the Log becomes `AI_SHOWCASE.md` for the Best AI-Powered Workflow Story bonus prize.

## Tools

| Tool | Used for | Highlights |
| -- | -- | -- |
| PyCharm | backend |  |
| DataGrip (or PyCharm's database tools) | exploring the build database `.cache/build.duckdb` and the app database `backend/data/app.duckdb` (DuckDB through SQLAlchemy Core) |  |
| WebStorm | frontend |  |
| JetBrains Air | agent tasks and agentic code review |  |
| Junie | coding agent |  |
| AI Assistant | chat, inline help and commit messages |  |

Highlights link to the best Log rows, pull requests or screenshots.

## Evidence in this repository

| Where | What it shows |
| -- | -- |
| `.idea/inspectionProfiles/` | shared project inspection profile |
| `.air/review/review-prompt.md` | the checklist for Air code review |
| `.agents/skills/` | nine review, TDD, debugging and verification skills Junie loads (MIT, sources pinned) |
| `.junie/commands/check.md` | `/check`: every CI check in order |
| `.github/workflows/junie-review.yml` | Junie reviews every pull request once `JUNIE_API_KEY` is set |
| `qodana.yaml` | PyCharm's inspections as a Qodana run (community Python linter) |
| `.run/` | Python run configurations for the CLI: debuggable, startable from PyCharm's MCP server |
| `.idea/dataSources.xml`, `.idea/sqldialects.xml`, `backend/sql/` | the read-only DataGrip connection to the aggregate app database and the queries that cross-check the API |
| `.junie/rules/project.md` | Junie rules: commit and pull request attribution, tasks, this Log |
| `.aiassistant/rules/` | AI Assistant project rules |
| `AGENTS.md`, `backend/AGENTS.md`, `frontend/AGENTS.md` | guidelines that Junie and Air agents follow |
| The plan and task list | the spec-driven workflow JetBrains recommends for Junie; kept in the research archive outside the repo |
| Commits | `git log --grep "Co-authored-by: Junie"` and `git log --grep "Assisted-by:"` |
| Pull requests | the JetBrains tools ticked in each description |
| `CHANGELOG.md` | the assisting tool next to each change |
| `docs/img/` | screenshots, named `YYYY-MM-DD-tool-topic.png` |

## Log

One row per notable session, newest at the bottom. Keep cells short; details belong in the pull request.

| Date | Who | Tool | Task | What it did | Kept or changed | Evidence |
| -- | -- | -- | -- | -- | -- | -- |
| 2026-11-29 | bury7 | Junie | Draft the plan and task list | Filled in the approach and three phases mapped to the requirements; wrote the phase tasks with checkpoints | Kept the phases and most tasks; trimmed the approach, fixed phase links and owners, added map outlines and the generated API hooks | plan and tasks (research archive) |
| 2026-11-29 | Junie | Junie | Clarify Riot IP and asset rules | Checked Riot's General Policies and aligned asset guidance with this coach-facing analytics tool | Pending developer review | [AGENTS.md](../AGENTS.md) |
| 2026-11-30 | bury7 | Junie | Review project setup changes | Reviewed the documentation and tooling patch, restored post-merge dependency sync, and excluded machine-specific IDE settings | Kept the phased plan; corrected frontend guidance and the shared IDE evidence description | plan and tasks (research archive) |
| 2026-12-09 | bury7 | Junie CLI (headless, default model mix) | Land the backend on a clean branch | Rebuilt the 95 local commits as 12 area commits on `feat/backend` in a worktree, kept both tools' trailers, proved an empty diff against the source, ran unit tests (90 pass), the OpenAPI check and prek. 63 model calls, about $0.10 | Kept | `feat/backend` (`3df0efd`..`ec0a67f`) |
| 2026-12-09 | bury7 | Junie CLI (headless) | Investigate a DataGrip finding: veto answers for 17/146 teams, matchup 144/146 | Traced both from the code: veto needs 2+ series with recorded steps, matchup rows are optional pair counters. Pinned the 404s with synthetic tests, relabelled the SQL column, documented it; 243 tests pass. Also noticed `hide()` lost the unit of hidden rates | Kept, checked by Claude Code | `backend/tests/integration/api/test_team_routes.py` |
| 2026-12-09 | bury7 | Junie CLI (headless) | Fix the bug Junie noticed: a rate hidden by the one-game-remainder rule always showed unit "maps" | Failing test first, one-line fix, `EXPORT_VERSION` 12; 244 tests pass; re-exported (leak scan clean). 56 model calls, about $0.10 | Kept | `backend/tests/unit/export/test_remainder.py` |
| 2026-12-09 | bury7 | Air (Junie agent) | Review `feat/backend` against `origin/main` | 13 min; read the code with 3 subagents, wrote throwaway synthetic tests to confirm leads (removed after), posted ~40 review comments. Verdict: needs changes; lead finding: kill positions from excluded games reach the map outline. Leads checked by hand before any fix | Kept as the fix list | `docs/img/2026-12-09-air-review.png` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Fix the five worst Air review findings, verified by reading the code first | One test-first commit each: a habit rate resting on one map is hidden; `ingest`/`export` refuse outputs that would ship raw data or overwrite the build; a unique export temp file removed on failure; players without a roster handle skipped instead of crashing the export; the runner-up never shown as the main Operator holder. `EXPORT_VERSION` 13; 257 tests pass. 159 model calls, about $0.39 | Kept, diff checked by Claude Code | `7679d78`..`eb3c8ff` |
| 2026-12-09 | bury7 | DataGrip | Schema and feature coverage of the app database | Explorer, exported diagram, and `feature_coverage.sql`: veto stored for 17 of 146 listed teams, matchup pair rows for 144; Junie traced both to expected rules (above) | Kept | [coverage](img/2026-12-09-datagrip-feature-coverage.png), [diagram](img/2026-12-09-datagrip-schema-diagram.png), [schema](img/2026-12-09-datagrip-schema.png) |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Merge `main` into the backend branch | Merged `origin/main` (an older guidance commit) with 11 conflicting files: kept the branch's versions and one still-true line from main, left the archived plan docs out, proved no conflicts remain; unit tests and prek pass | Kept | `dda0203` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Cut code comments to the why | 436 to 222 comment lines across 46 files, `shortcut:` notes, pragmas and the export history kept; 257 tests and prek pass. 276 model calls, about $0.63 | Kept; Claude Code compared every changed file's syntax tree before and after: no code changed | `6d5e8ff` |
| 2026-12-09 | Junie | Junie | Complete Air backend review fixes | Added synthetic regressions and fixes for atomic build writes, stale-export startup checks, spot ranking, decided-round counts, and excluded-only map outlines; confirmed the map/cache fixes were already committed on this branch. 263 tests pass | Pending developer review | `28ad786`, `96ec196`, `6884225`, `d8fd609`, `d4d6f0f`, `f5786e9`, `c9b0bff`, `eb8e42e` |
| 2026-12-09 | Junie | Junie | Complete remaining Air backend review fixes | Added synthetic regressions and fixes for reversed-kill Operator tracking, veto rates, hidden matchup totals, key collisions, rate-limit identity/eviction and demo credentials/layers; bumped `EXPORT_VERSION` to 15 | Pending developer review | `f7ef7b1`–`96c85c3` |
| 2026-12-09 | bury7 | PyCharm HTTP client | Run the team requests with their response tests | `backend/http/team.http` against the served app database (export version 15): 30 of 30 response tests passed | Kept | [screenshot](img/2026-12-09-pycharm-http-client.png) |
| 2026-12-09 | bury7 | PyCharm debugger | Step into a live matchup request | Debugged `val-scout serve`, stopped in the matchup route (`api/routes/team.py:95`) before any stored answer loads, so the screenshot shows only the request (team, window, opponent) | Kept | [screenshot](img/2026-12-09-pycharm-debugger.png) |
