# AGENTS.md (backend)

FastAPI + DuckDB + Polars API.

## Structure

- Code lives in `src/val_scout/`; `tests/` mirrors it.
- `ingest/` reads the GRID feeds and writes tables to `.cache/val_scout.duckdb`. Nothing else writes the database.
- `dao/` is the only code that runs SQL. It receives a DuckDB connection (read-only for the API) instead of opening its own.
- `services/` turns DAO results into answers. `schemas/` holds the Pydantic models that define the API contract. `api/routes/` only connects HTTP to services.
- `core/` holds settings: paths and `STL_DATA_DIR`.

## Conventions

- Fix ruff findings instead of adding `noqa`; add a rule to the ignore list only with a reason.
- Pass tables between steps as Polars DataFrames.
- Tests build GRID-shaped data in code (`tmp_path`) and never read the real data repo.
- After changing API models or routes, regenerate `contract/openapi.json`.

## Commands

Run from the repo root: `uv run pytest` · `uv run ruff format` · `uv run ruff check --fix` · `uv run ty check`
