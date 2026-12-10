# The API over the aggregate-only app database from `val-scout export`, mounted at
# /data/app.duckdb at run time (docs/decisions.md).
FROM python:3.14-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_NO_DEV=1
COPY pyproject.toml uv.lock ./
COPY backend/pyproject.toml backend/
COPY backend/src backend/src
RUN uv sync --locked --no-dev --extra local --package val-scout
EXPOSE 8200
# VAL_SCOUT_PASSWORD turns on the shared demo password
CMD ["uv", "run", "--no-sync", "val-scout", "serve", "--data", "/data/app.duckdb", "--host", "0.0.0.0", "--port", "8200"]
