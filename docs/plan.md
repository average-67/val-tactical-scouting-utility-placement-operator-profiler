# Plan

How we build it, derived from `docs/requirements.md`. The tasks for each phase are in `docs/tasks.md`.

## Key choices

- **Stack.** Python 3.15 with uv, FastAPI, one DuckDB file in `.cache/` (no Parquet) and Polars (no pandas); a React frontend that generates its API client from `contract/openapi.json`. One language per side, one dataframe library, and no database server.
- **Hosted demo.** One container on a free host: FastAPI serves the API and the built frontend, with aggregated tables only, never raw GRID data. The rules ask for a demo link for websites; README keeps the local run steps.

## Approach

- Build one evidence-first workflow end to end before widening the analysis: a coach picks an opponent and map, sees a visual pattern, and can check the rounds behind it.
- The backend picks eligible games from `meta/` (`session_valid = True`), streams only the feeds it needs, folds partial `seriesState` and `!` reversals, joins ability supplements on `grid_event_id`, and stores aggregates in DuckDB. Tests use GRID-shaped fixtures only.
- Every figure carries its count, denominator and filters (`x/n rounds`). Empty and small samples are shown as such, never hidden.
- Utility positions are where the caster stood and aimed, not where the utility landed; the UI says so. Maps are drawn without Riot art, from our own outlines.
- Answers are visual, not a chatbot, as the judges ask.

## Phases

### 1. MVP: utility scouting

Covers: What to Build; Core Capabilities (utility placement, dynamic filtering, coach-friendly visualizations, evidence); What Judges Look For.

One complete path: opponent and map, then filters for player, agent, ability and side, then a heatmap of casts with `x/n rounds`. Placeable utility comes first (trapwires, alarm bots, walls, trips). Done when a coach can find one useful insight in the UI and trace it to its rounds.

### 2. Operator profiler

Covers: Core Capabilities (Operator profiler, dynamic filtering, evidence).

Operator buys and holds per round from loadouts at `round-ended-freezetime`, who carries it, and where they set up on defense over round time. Adds patch (`meta/games.csv`) and composition (`meta/rosters.csv`) filters. An "aggressive or passive" label needs a stated rule; without one, show the raw positions and timings.

### 3. Next level and submission

Covers: Taking it to the next level (anti-strat, self-scouting); What to Submit; Judging Criteria.

Evidence-backed response ideas, withheld when the sample is too small; self-scouting for Cloud9 and Cloud9 GC; the hosted demo; README, video and `AI_SHOWCASE.md`.
