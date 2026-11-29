# Tasks

Checklist by phase from [the plan](plan.md). Tick a task only when its "done when" holds and its tests pass. Each phase ends with a checkpoint that both developers review. Pull requests name the tasks they complete.

## 1. MVP: utility scouting

- [ ] 1.1 Eligible game catalog (backend): done when series and games are read from `val/series.csv` and `meta/`, games without `session_valid = True` are excluded, and fixture tests cover valid and invalid rows (plan §1).
- [ ] 1.2 Stream and normalize events (backend): done when feeds are streamed into `.cache/val_scout.duckdb`, `!` reversals and partial `seriesState` are handled, a re-run skips series already ingested, and fixture tests cover these cases (plan §1).
- [ ] 1.3 Utility casts (backend): done when `player-used-ability` events are joined to supplements on `grid_event_id`, casts without a supplement are kept and flagged, and positions are labelled as cast positions, not landing spots (plan §1).
- [ ] 1.4 Map outlines (backend): done when each map has an original outline built from player positions, so heatmaps need no copied Riot map art or game UI (plan §1).
- [ ] 1.5 Utility aggregates and API (backend): done when opponent, map, player, agent, ability and side filters return heatmap-ready aggregates with counts and eligible-round denominators, API tests pass, and `contract/openapi.json` is regenerated (plan §1).
- [ ] 1.6 Scout selection and filters (frontend): done when a coach can pick an opponent and map and apply the utility filters through the orval-generated hooks (`npm run api`) (plan §1).
- [ ] 1.7 Utility heatmap and evidence (frontend): done when casts are drawn over the map outline and every number shows `x/n rounds`, including empty and small-sample states (plan §1).
- [ ] 1.8 Checkpoint (both): done when all tests pass and both developers have reviewed the utility workflow in the running app (plan §1).

## 2. Operator profiler

- [ ] 2.1 Operator buys and holds (backend): done when loadouts at `round-ended-freezetime` give per-round Operator buys, holds and owner changes by player and agent, with fixture tests for missing and changing owners (plan §2).
- [ ] 2.2 Operator positions over round time (backend): done when defensive positions are summarized by player, map, side and round-time window at the source sample rate (once per second in VCT Americas 2025), with tests for empty and partial timelines (plan §2).
- [ ] 2.3 Patch, composition and weapon filters (backend): done when patch (`meta/games.csv`), composition (`meta/rosters.csv`) and weapon filters work on all aggregates and keep the correct denominators (plan §2).
- [ ] 2.4 Operator profiler views (frontend): done when coaches can see Operator buys, owners and positions over round time, each figure with `x/n rounds` (plan §2).
- [ ] 2.5 Checkpoint (both): done when all tests pass and both developers have reviewed the utility and Operator workflows in the running app (plan §2).

## 3. Next level and submission

- [ ] 3.1 Response ideas (backend): done when each suggestion links to the pattern and rounds behind it, states its rule, and is withheld when the sample is too small (plan §3).
- [ ] 3.2 Self-scouting (both): done when every analysis can target Cloud9 and Cloud9 GC, and the API and UI mark self-scout results (plan §3).
- [ ] 3.3 Hosted demo (backend): done when one container serves the API and the built frontend with aggregated results only, and a smoke check passes on the public URL (plan §3).
- [ ] 3.4 Coach-facing finish (frontend): done when the views explain filters, evidence, data limits and response ideas without technical knowledge (plan §3).
- [ ] 3.5 Submission materials (both): done when the README (features, methodology, run steps, demo and video links), the Tools table in `docs/jetbrains.md`, `AI_SHOWCASE.md` and a public video under 3 minutes are ready, the video has no unpermitted third-party trademarks or copyrighted material/music, and the demo stays up through judging (plan §3).
- [ ] 3.6 Checkpoint (both): done when all tests and the demo smoke check pass and both developers have reviewed the submission (plan §3).
