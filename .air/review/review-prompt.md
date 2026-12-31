# Review guidelines

Check every change against `AGENTS.md` and the `AGENTS.md` of the folder it touches. Flag:

- GRID data in the change: files, raw events, positions, GRID IDs, database dumps.
- SQL in `backend/` outside `backend/src/val_scout/dao/`.
- A table or view the API reads that is not in `database/`, or a changed table without a migration.
- A number shown to coaches without its sample size (`x/n rounds`).
- A number counted in two places.
- A test that reads real data, or a test that could not fail.
- A changed API model or route without a new `contract/openapi.json`.
- Riot images from anywhere but the VALORANT content catalog and Data Dragon, and any Riot, game or league logo.
- Comments and docstrings in code.

List real problems first, each with the file, the line and a suggested fix. Report every real problem you find, and keep each point short.
