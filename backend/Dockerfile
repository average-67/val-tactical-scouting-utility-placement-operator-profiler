FROM python:3.14-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_FROZEN=1 UV_LINK_MODE=copy UV_NO_DEV=1 UV_PYTHON_DOWNLOADS=never \
    PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 VAL_SCOUT_CLIENT_IP_HEADER=x-real-ip

COPY pyproject.toml uv.lock .python-version ./
COPY backend/pyproject.toml backend/
COPY database/pyproject.toml database/
COPY grid_loader/pyproject.toml grid_loader/
RUN uv sync --package val-scout --package vantage-database --no-install-workspace
COPY backend/src backend/src
COPY database database
RUN uv sync --package val-scout --package vantage-database

USER nobody
EXPOSE 8200
CMD ["sh", "-c", "exec val-scout serve --host 0.0.0.0 --port ${PORT:-8200}"]
