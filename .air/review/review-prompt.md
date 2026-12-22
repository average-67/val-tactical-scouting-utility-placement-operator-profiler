# Review guidelines

Check every change against the `AGENTS.md` files. Flag:

- GRID data, data extracts, notebook output or `.cache/` files in the change.
- SQL outside `backend/src/val_scout/dao/`, or a DAO opening its own database connection.
- API responses that state a tendency without its sample size (`x/n rounds`).
- Tests that read the real data repo instead of synthetic data.
- Changed API models or routes without a regenerated `contract/openapi.json`.
- Riot assets outside Data Dragon and the VALORANT Public Content Catalog; Riot, game, league or team logos; Riot fonts; client chrome or sounds; more than one splash image per screen; branding that implies official affiliation.
- Text that is not in English.

List real problems first, each with the file, the line and a suggested fix. Report every real problem you find: keep each point tight, but never leave one out to keep the review short.
