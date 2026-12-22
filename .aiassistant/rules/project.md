# Project rules

Full guide: `AGENTS.md`.

- GRID data is licensed for this hackathon only. Never commit, paste or upload the GRID files or the databases built from them, and never republish raw event streams or GRID IDs. Results, statistics, match history and replays may appear in the hosted demo. Tests use synthetic data.
- Use Riot's game content, never Riot's client: Data Dragon (LoL) and the VALORANT Public Content Catalog images are allowed, with Riot's legal notice in the app, at most one splash image per screen. No Riot, game, league or team logos, no Riot fonts, no client chrome or sounds, nothing that implies official affiliation. Use game/entity names only as accurate, descriptive identifiers, not project branding.
- Every number shown to coaches carries its sample size (`x/n rounds`).
- Only `backend/src/val_scout/dao/` queries the DuckDB tables (SQLAlchemy Core). Routes call services; services call DAOs.
- `contract/openapi.json` is generated. Never edit it by hand.
- English only.
- Frontend structure, conventions and commands are in `frontend/AGENTS.md`.
