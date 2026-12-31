#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export DATABASE_URL=postgresql://vantage@127.0.0.1:5434/vantage-db
docker compose up --detach --wait postgres
uv run grid-loader load "$@"
uv run val-scout evaluate --markdown /dev/null
