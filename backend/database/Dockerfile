# The night job of Vantage's database: starts, loads what GRID changed, ends.
#   podman build -f backend/database/Dockerfile -t val-scout-night .        in the main folder of the repository
#   podman run --rm -e DATABASE_URL -e VAL_SCOUT_KEY val-scout-night
FROM python:3.14-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/uv
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client zstd && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_NO_DEV=1 UV_FROZEN=1 UV_PYTHON_DOWNLOADS=never \
    PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 HOME=/app DATABASE_FILES=/tmp/files

# dependencies first: a source change rebuilds only the layers below
COPY pyproject.toml uv.lock .python-version ./
COPY backend/pyproject.toml backend/
RUN uv sync --group database --no-install-workspace
COPY backend/src backend/src
RUN uv sync --group database
# DuckDB's time zones: without this every night downloads them
RUN python -c "import duckdb; duckdb.execute('INSTALL icu')"
COPY backend/database backend/database

USER nobody
CMD ["python", "backend/database/night.py"]
