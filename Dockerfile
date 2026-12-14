# The Railway image: the API and the React app on one origin. Built from git alone (the deploy
# workflow runs `railway up`); the app database is not in it: it lives on the volume at /data,
# uploaded by deploy/railway-data.sh (GRID licence: only the leak-scanned aggregates leave the machine).
FROM node:24-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend ./
# shortcut: a deep link (/veto) gets index.html with status 404; a real SPA fallback route if it matters
RUN npm run build && cp dist/index.html dist/404.html

FROM python:3.14-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_NO_DEV=1 UV_FROZEN=1 UV_PYTHON_DOWNLOADS=never \
    PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1

# dependencies first: a source change rebuilds only the layers below
COPY pyproject.toml uv.lock .python-version ./
COPY backend/pyproject.toml backend/
RUN uv sync --package val-scout --no-install-workspace
COPY backend/src backend/src
RUN uv sync --package val-scout
# the API serves the repo's demo/ folder at /: here it is the built React app
COPY --from=web /web/dist demo

# Railway's edge overwrites X-Real-IP with the client's address: the rate limit counts by it
ENV VAL_SCOUT_CLIENT_IP_HEADER=x-real-ip VAL_SCOUT_APP_DB=/data/app.duckdb
EXPOSE 8200
# waits for the first data upload instead of crash-looping on an empty volume
CMD ["sh", "-c", "until [ -f \"$VAL_SCOUT_APP_DB\" ]; do echo 'waiting for the app database (deploy/railway-data.sh)'; sleep 5; done; exec val-scout serve --host 0.0.0.0 --port ${PORT:-8200}"]
