#!/usr/bin/env bash
# Send the leak-scanned app database and the team logos to Railway's volume, then restart the app.
# The data is built from GRID files that never leave this machine. By hand only: Railway's tool does
# not let an AI agent delete files.
set -euo pipefail
service=vantage
data=$(git rev-parse --show-toplevel)/backend/data
db=$data/app.duckdb
logos=${VAL_SCOUT_LOGOS:-$data/logos}
[ -f "$db" ] || { echo "no $db: run \`uv run val-scout export\` first" >&2; exit 1; }
[ "$(basename "$logos")" = logos ] || { echo "$logos: the folder must be named logos" >&2; exit 1; }
files() { railway volume files --volume "$service-data" "$@"; }

# the server reads the old file until deploy/start.sh swaps in the finished one
files upload --overwrite "$db" /app.duckdb.part
files rename /app.duckdb.part /app.duckdb.new
if [ -d "$logos" ]; then
  # the whole folder, so a logo removed here is removed there
  files delete --yes /logos || echo "no logos deleted: fine on the first run"
  files upload "$logos" /
fi
railway redeploy --service "$service" --yes
echo "done when /api/health says \"status\":\"ok\""
