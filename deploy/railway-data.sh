#!/usr/bin/env bash
# Upload the leak-scanned app database to the service's volume and restart the service:
# deploy/railway-data.sh <service>. Code deploys from GitHub; the data, built from GRID files that
# never leave this machine, goes only this way.
set -euo pipefail
service=${1:?usage: deploy/railway-data.sh <service>}
db=$(git rev-parse --show-toplevel)/backend/data/app.duckdb
[ -f "$db" ] || { echo "no $db: run \`uv run val-scout export\` first" >&2; exit 1; }
railway volume --service "$service" files upload --overwrite "$db" /app.duckdb
logos=${VAL_SCOUT_LOGOS:-$(dirname "$db")/logos}
if [ -d "$logos" ]; then
  for f in "$logos"/*; do
    railway volume --service "$service" files upload --overwrite "$f" "/logos/$(basename "$f")"
  done
fi
railway redeploy --service "$service" --yes
