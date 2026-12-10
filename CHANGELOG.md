# Changelog

Generated from the commit history with [git-cliff](https://git-cliff.org): `uvx git-cliff -o CHANGELOG.md`.

## Unreleased

### Features

- **frontend:** Init vite react app (#1)
- **ingest:** Build GRID ingestion pipeline (with Claude Code) (with Junie)
- **storage:** Add database access layer (with Claude Code) (with Junie)
- **core:** Add scouting domain rules (with Claude Code) (with Junie)
- **schemas:** Define scouting response models (with Claude Code) (with Junie)
- **services:** Add team scouting reports (with Claude Code) (with Junie)
- **services:** Add spatial and Operator analysis (with Claude Code) (with Junie)
- **api:** Expose scouting endpoints and contract (with Claude Code) (with Junie)
- **export:** Add aggregate export and CLI (with Claude Code) (with Junie)

### Fixes

- **backend:** Clarify feature coverage query (with Junie)
- **export:** Keep the unit of a rate hidden by the remainder rule (with Junie)
- **habits:** Hide a habit rate that rests on one map (with Junie)
- **cli:** Refuse outputs that would ship raw data or overwrite the build (with Junie)
- **export:** Unique temp file, removed on failure (with Junie)
- **services:** Skip players without a roster handle (with Junie)
- **operator:** Never show the runner-up as the main holder (with Junie)
- **maps:** Count only kept games in the map outline (with Junie)
- **api:** Cache key keeps the order of repeated query values (with Junie)
- **storage:** A failed ingest keeps the previous build (with Junie)
- **maps:** Count only kept games in the map outline (with Junie)
- **api:** Every entry point refuses a stale export (with Junie)
- **spots:** Filter by the floor before taking the top 8 (with Junie)
- **spots:** Cast rounds and their denominator count the same rounds (with Junie)
- **maps:** Count only kept games in the map outline (with Junie)
- **ingest:** A reversed kill restores the Operator holder (with Junie)
- **veto:** Compare pick rates over the same series (with Junie)
- **matchup:** A hidden side hides the total (with Junie)
- **rows:** Team and player keys never collide (with Junie)
- **api:** Rate limit cannot be bypassed with a forged header (with Junie)
- **demo:** Password stays with its API origin; defense layer shows defense only (with Junie)
- **api:** Structured OPTIONS errors and clipped field paths, as in the LoL backend (with Claude Code)
- **ingest:** Every envelope updates state before filtering (with Junie)
- **export:** Window filter before rollups, one player eligibility (with Junie)
- **spots:** Nearby casts need distinct-game support (with Junie)
- **operator:** A hidden timing window hides its stance (with Junie)
- **export:** Catalog counts match the kept units (with Junie)
- **export:** Findings never echo rejected identifiers (with Junie)
- **veto:** Reverted steps dropped, sequence renumbered (with Junie)
- **export:** Event membership from the build, not a regex (with Junie)
- **export:** Event keys never collide (with Junie)
- **demo:** Empty team list and reconnect clear stale state (with Junie)
- **demo:** Hidden and missing are told apart (with Junie)
- **demo:** Rates render as x/n (with Junie)
- **export:** Keep units per team, map and event again so windows nest (with Claude Code)

### Docs

- Document backend and agent workflows (with Claude Code) (with Junie)
- **jetbrains:** Air review of the VAL backend; Junie's coverage and unit fixes (with Claude Code)
- **jetbrains:** Junie's five fixes from the Air review (with Claude Code)
- **project:** Add guidance and phased roadmap (#2) (with Junie) (with Junie) (with Junie)
- **img:** DataGrip schema, diagram and feature coverage of the VAL app database (with Claude Code)
- **jetbrains:** Log Junie's comment cut, guide, merge and DataGrip sessions (with Claude Code)
- **showcase:** AI_SHOWCASE.md, what each agent and JetBrains tool did, with evidence (with Claude Code)
- **jetbrains:** Log Air review fixes (with Junie)
- **jetbrains:** Log remaining Air review fixes (with Junie)
- **img:** PyCharm HTTP client and debugger on the VAL API (with Claude Code)
- **jetbrains:** Air review findings and the commits that fixed them (with Claude Code)
- **showcase:** Second round of fixes and the IDE runs (with Claude Code)
- **jetbrains:** Tools table with highlights, reviewed log rows (with Claude Code)
- Name the remainder rule in the docs list (with Claude Code)
- **showcase:** Corrections from Junie Lite's fact-check (with Claude Code)
- **jetbrains:** Log the showcase fact-check (with Claude Code)
- **changelog:** Regenerated from the commits (with Claude Code)
- **junie:** Record Air review fixes (with Junie)
- **backend:** The full list of files shared with the sibling app (with Claude Code)
- **jetbrains:** The window-keep regression the real export caught (with Claude Code)
- **changelog:** Regenerated from the commits (with Claude Code)
- **changelog:** Regenerated from the commits (with Claude Code)
- **changelog:** Regenerated from the commits (with Claude Code)
- **img:** Qodana after the fixes, 0 problems (with Claude Code)

### Code quality

- **backend:** Add shared test support (with Claude Code) (with Junie)
- **backend:** Cut comments to the why (with Junie)
- **backend:** Shared plumbing comments match the League of Legends app (with Claude Code)
- **backend:** Shared cache file identical to the League of Legends app; drop a stale comment (with Claude Code)
- **http:** HTTP client checks of the documented error codes (with Claude Code)
- **core:** Evidence and settings text identical to the LoL backend (with Claude Code)
- **export:** Use build mapping in remainder cases (with Junie)
- **backend:** Qodana findings from the pull request run (with Junie)
- **spots:** Copy.replace instead of NamedTuple.\_replace (with Claude Code)

### Tooling

- Initial repo structure
- Pin setup-uv and qodana-action to existing tags
- Simplify gitattributes comments
- Configure backend tooling and CI (with Claude Code) (with Junie)
- **tooling:** Add local backend workflows (with Claude Code) (with Junie)
- **qodana:** Exclude the false positives found on the LoL app; log Junie's branch rebuild (with Claude Code)
- **qodana:** Run the Qodana scan on pull requests and main, results in Qodana Cloud (with Claude Code)
- **merge:** Bring main's guidance commit into the backend branch (with Junie)
- **junie:** Review with the free Junie Lite model (with Claude Code)
- **junie:** Drop stale workflow comments (with Claude Code)
- **junie:** Back to the default model; Junie Lite cannot run with an API key (with Claude Code)
- **qodana:** Private helpers and fake protocols are fine in tests (with Claude Code)
- Drop the Junie review workflow; log the Qodana pull request run (with Claude Code)
