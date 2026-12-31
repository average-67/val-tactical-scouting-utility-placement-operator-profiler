#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
from=${1:?"usage: scripts/copy-data.sh <address of a database that has the data>"}
in_postgres() { docker compose exec --no-TTY postgres "$@"; }
docker compose up --detach --wait postgres
in_postgres dropdb --username vantage --maintenance-db postgres --if-exists --force vantage-db
in_postgres createdb --username vantage --maintenance-db postgres vantage-db
pg_dump --format=custom --no-owner --no-privileges "$from" |
  in_postgres pg_restore --username vantage --dbname vantage-db --no-owner --exit-on-error
docker compose run --rm migrate
docker compose restart backend
