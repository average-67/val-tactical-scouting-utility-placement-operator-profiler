#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export DATABASE_URL=postgresql://vantage@127.0.0.1:5434/vantage-db
dump=vantage-db.dump
in_postgres() { docker compose exec --no-TTY postgres "$@"; }

docker compose up --detach --wait postgres
uv run grid-loader migrate
filled=$(in_postgres psql --username vantage --tuples-only --no-align --command 'select exists (select from matches)' vantage-db)
if [ $# -eq 0 ] && [ "$filled" = f ] && [ -f "$dump" ]; then
  in_postgres dropdb --username vantage --maintenance-db postgres --force vantage-db
  in_postgres createdb --username vantage --maintenance-db postgres vantage-db
  in_postgres pg_restore --username vantage --dbname vantage-db --no-owner --single-transaction <"$dump"
  uv run grid-loader migrate
  [ -n "${VAL_SCOUT_KEY:-}" ] || exit 0
elif [ $# -gt 0 ] || [ "$filled" = f ] || [ -z "${VAL_SCOUT_KEY:-}" ]; then
  uv run grid-loader load "$@"
fi
[ -z "${VAL_SCOUT_KEY:-}" ] || uv run grid-loader nightly
uv run val-scout evaluate --markdown /dev/null
in_postgres pg_dump --username vantage --format=custom --no-owner --no-privileges vantage-db >"new-$dump"
mv "new-$dump" "$dump"
