# Review guidelines

Check every change against the `AGENTS.md` files and `docs/requirements.md`. Flag:

- GRID data, data extracts, notebook output or `.cache/` files in the change.
- SQL outside `backend/src/val_scout/dao/`, or a DAO opening its own database connection.
- API responses that state a tendency without its sample size (`x/n rounds`).
- Tests that read the real data repo instead of synthetic data.
- Changed API models or routes without a regenerated `contract/openapi.json`.
- Riot art, maps, logos, icons, sounds or other protected assets without permission; Riot-style product UI or branding that implies official affiliation. Descriptive game/entity names used to identify analyzed data are distinct from branding; see `docs/requirements.md`.
- Text that is not in English.

List real problems first, each with the file, the line and a suggested fix. Keep the review short.
