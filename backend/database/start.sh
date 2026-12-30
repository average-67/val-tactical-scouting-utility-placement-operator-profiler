#!/bin/bash
# Starts the local PostgreSQL if it is not running, then the test page on http://localhost:8301
set -euo pipefail
cd "$(dirname "$0")"; unset VIRTUAL_ENV
if [ -z "${DATABASE_URL:-}" ]; then
  D=$(uv run -q python -c "from config import ROOT; print((ROOT / 'builds/pg/lookout').resolve())")
  pg_ctl -D "$D" status >/dev/null || pg_ctl -D "$D" -l "$D/log" -o "-p 5544 -k $D/sock -c listen_addresses=127.0.0.1" -w start >/dev/null
fi
echo "http://localhost:8301"
exec uv run -q python serve.py
