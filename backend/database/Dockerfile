# Vantage's nightly GRID Open Access data loading: starts, loads what is new, ends. How to deploy it: docs/deploy.md
FROM ghcr.io/astral-sh/uv:0.13.13-python3.14-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client zstd
WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONPATH=/app/backend/src UV_FROZEN=1 HOME=/app DATABASE_FILES=/tmp/files

COPY pyproject.toml uv.lock .python-version ./
COPY backend/pyproject.toml backend/
RUN uv sync --only-group data-loading && python -c "import duckdb; duckdb.execute('INSTALL icu')"

# only the parts of the app it uses; a new part must also be in the watch paths on Railway
COPY backend/src/val_scout/__init__.py backend/src/val_scout/
COPY backend/src/val_scout/core backend/src/val_scout/core
COPY backend/src/val_scout/dao backend/src/val_scout/dao
COPY backend/src/val_scout/data backend/src/val_scout/data
COPY backend/src/val_scout/ingest backend/src/val_scout/ingest
COPY backend/src/val_scout/openaccess backend/src/val_scout/openaccess
COPY backend/src/val_scout/schemas backend/src/val_scout/schemas
COPY backend/database backend/database

USER nobody
CMD ["python", "backend/database/grid_open_access_data_loading.py"]
