# Project rules

Full guide: `AGENTS.md`.

- GRID data is licensed for this hackathon only. Never commit, paste or upload it or anything built from it; only aggregated results may appear in the hosted demo. Tests use synthetic data.
- Use original product visuals and audio, including our own map outlines. No Riot art, maps, logos, icons, sounds or other protected assets without permission; use game/entity names only as accurate, descriptive identifiers, not project branding.
- Every number shown to coaches carries its sample size (`x/n rounds`).
- Only `backend/src/val_scout/dao/` queries the DuckDB tables (SQLAlchemy Core). Routes call services; services call DAOs.
- `contract/openapi.json` is generated. Never edit it by hand.
- English only.
- Frontend structure, conventions and commands are in `frontend/AGENTS.md`.
