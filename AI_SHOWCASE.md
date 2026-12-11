# AI-powered workflow: a VALORANT scouting tool for coaches

A coach scouting an opponent needs their utility placement habits, Operator play and map veto, each with the number of rounds or maps behind it. We built that over the licensed GRID pro games. The licence forbids publishing any single game, so every number has to survive a privacy floor.

This file shows how the work was split between agents and JetBrains tools, what each one found, and what we learned. Claims link to a commit, a file or a screenshot in this repository; session figures (time, model calls, cost) are the tools' own reports. The session-by-session record is the Log in [docs/jetbrains.md](docs/jetbrains.md).

## Who did what

| Agent or tool | Role | Evidence |
| -- | -- | -- |
| Claude Code (not a JetBrains tool) | Tested ideas on the data; designed and built the backend test-first; checked every agent's diff | `Assisted-by: Claude Code` trailers |
| Junie (Air, CLI) | Rebuilt the branch, investigated a database finding, fixed every confirmed review finding test-first, merged `main`, trimmed the comments | `Co-authored-by: Junie` trailers |
| Air | Reviewed the whole backend branch with subagents and throwaway synthetic tests | [review](docs/img/2026-12-09-air-review.png) |
| DataGrip | Checked which teams the stored answers cover | `backend/sql/`, `.idea/dataSources.xml`, screenshots |
| PyCharm | Run configurations, HTTP client requests with response tests | `.run/`, `backend/http/` |
| Qodana | PyCharm's inspections over the backend, then on every pull request | `qodana.yaml`, `.github/workflows/code_quality.yml` |

Rule we kept: one agent builds, a different tool finds the problem, Junie fixes it test-first, and a person checks the diff.

## What we tried, what helped, what we learned

### 1. Landing the branch

- **Tried:** the backend was built on a local branch of 95 working commits.
- **Helped:** Junie CLI rebuilt it as 12 area commits on `feat/backend` (`3df0efd` to `ec0a67f`), kept every tool's trailer, and proved an empty diff against the source branch (63 model calls, about $0.10).
- **Learned:** headless Junie with a narrow brief and a hard proof step ("the diff must be empty") is cheap and safe for mechanical git work.

### 2. A database question that led to a bug

- **Tried:** a DataGrip query over the app database: which features have stored answers for how many of the 146 listed teams. Veto had 17, matchup 144.
- **Helped:** Junie traced both from the code: veto needs 2+ series with recorded steps, and matchup rows are optional extras. It pinned the expected 404s with synthetic tests (`9127d11`). While reading, it noticed a real bug: a rate hidden by the one-game-remainder rule always got the unit "maps", even for rounds. It fixed that test-first (`24d60d3`).
- **Learned:** an agent sent to explain a number reads the code around it and finds what nobody asked about. Ask it to list side findings rather than fix them, then decide.

![Feature coverage in DataGrip](docs/img/2026-12-09-datagrip-feature-coverage.png)

### 3. Review loop: Air finds, Claude Code checks, Junie fixes

- **Tried:** Air reviewed `feat/backend` against `main` for 13 minutes. It used three subagents and temporary synthetic tests, then removed them, and posted about 40 comments.
- **Checked:** before any fix, we read the code behind each of the 24 distinct leads: 17 real, 3 not real, 4 unverifiable without opening the data.
- **Helped:** Junie fixed the five worst in a separate worktree, one test-first commit each (`7679d78` to `eb3c8ff`; 257 tests pass, about $0.39):
  - a habit rate resting on one map is now hidden (privacy);
  - ingest and export refuse outputs that would ship raw data or overwrite the build;
  - the export temp file is unique and deleted on failure;
  - a player missing from rosters no longer crashes the export;
  - the runner-up is never shown as the main Operator holder.
- **Learned:** a review that writes its own tests produces many confirmed leads, but not all of them hold. A second read of the code before fixing kept Junie off the wrong ones.

![Air review](docs/img/2026-12-09-air-review.png)

### 4. Keeping the branch mergeable and readable

- **Merge:** `main` had an older guidance commit that conflicted in 11 files. Junie merged it, kept one still-true line from `main`, and proved no conflicts remain (`dda0203`).
- **Comments:** Junie cut the backend's comments to the ones that explain why, from 436 lines to 222, changing no code (`6d5e8ff`). We checked this by comparing the syntax tree of every changed file before and after.
- **Qodana:** on the pull request, 17 notices and no warnings. Junie Lite fixed them without changing behaviour (`932072b`, `c745b96`); tests may use private helpers and fake classes (`qodana.yaml`).

Before:

![Qodana on the pull request, before](docs/img/2026-12-10-qodana-pr-comment.png) ![Qodana Cloud, before](docs/img/2026-12-10-qodana-cloud.png)

After:

![Qodana on the pull request, after](docs/img/2026-12-10-qodana-pr-comment-after.png) ![Qodana Cloud, after](docs/img/2026-12-10-qodana-cloud-after.png)

### 5. The second round of fixes

- **Tried:** after the first five fixes, Junie Lite worked through the rest of the review in a separate worktree, one test-first commit per finding.
- **Helped:** 12 more fixes (`28ad786` to `96c85c3`): kill positions from excluded games no longer reach the map outline; a failed ingest keeps the previous build; every entry point refuses an outdated database; spot and cast counts use the same rounds; a reversed kill restores the Operator holder; the rate limit ignores forged forwarding headers; the demo keeps its password with its own API address. [docs/jetbrains.md](docs/jetbrains.md) maps every review finding to its commit or the reason it was not a bug.
- **Learned:** a cheaper model does well on fixes when the brief names the file, the line and the failing case. We still read every diff before landing it.

### 6. Seeing it run in the IDE

- **HTTP client:** `backend/http/team.http` against the served database, with a response test on every request; `backend/http/errors.http` checks the 404, 405 and 422 error codes.
- **Debugger:** stopped in the matchup route before any stored answer loads, so the screenshot shows only the request.

![HTTP client](docs/img/2026-12-09-pycharm-http-client.png) ![Debugger](docs/img/2026-12-09-pycharm-debugger.png)

### 7. A privacy hole caught before it shipped

- **Tried:** a new default window (the team's latest patches until 5 maps), chosen because it predicted the next comp 6.7 points better than the season. Before committing, Junie Lite reviewed the diff read-only, asked only to look for a published count that gives one map back by subtraction.
- **Helped:** it found one. An event without a year in its name can run across two seasons; the check split maps per event, so 5 maps in the new window against 4 in the season could leave one 2025 map. The case was concrete enough to become a failing test as written (`test_meta_window_never_leaves_one_map_of_a_season_in_an_event`); the fix splits each event by season. The same reading pattern then found two more gaps in the LoL version (a side slice and head-to-head games), each fixed test-first in the LoL repo (`bf70103` there). The real-data export's leak scan passed only after the fixes.
- **Learned:** a cheap read-only review with a narrow question ("can any count give one game back?") finds what tests written by the same author miss. Run it before the slow export, not after.

### 8. Where agents went wrong

- A Junie session failed on the first try because we passed the wrong flag. Rerunning without it worked.
- Junie logged its own sessions as "pending developer review". We rewrote those Log rows with what was checked.
- 4 review leads could not be confirmed without opening the licensed data, so they stay open rather than guessed.
- An agent's worktree link to `frontend/node_modules` was not covered by the ignore rule; the same link was committed in the LoL repo, so we widened the rule here too (PR #19).

### 9. A read-only review before every real export

- **Tried:** every branch of the last round (Operator pickups, the economy table, the filter tests on every route, the final code-quality pass) got the same narrow read-only Junie Lite review before its one real export, with the vendored Python skills in `.agents/skills/` for the last pass.
- **Helped:** it found two privacy holes that the branch's own tests missed: a killer with no loadout row counted as an Operator pickup, and the round wins left over after the shown buy kinds gave back a hidden one-round buy's result. Both became failing tests before the fix (the second is the `economy_won` relation in `export/remainder.py`), and the real export's leak scan was clean after them.
- **Learned:** asking "can any published count give one round back by subtraction?" keeps finding holes in new aggregates, so the question goes into every review brief.
- **Speed:** the profile of the full export showed half its time in one loop (each team re-scanning every league cast). A shared index per window and side took the export from about 1000 s to 491 s, with every table identical row by row (PR #20).

## Data rule

GRID data never left the machine. There are no transcripts, rows or IDs here, and the screenshots show team and champion or agent names and aggregates, never a single game's rows.
