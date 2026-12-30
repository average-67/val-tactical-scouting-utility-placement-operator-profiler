#!/bin/bash
# Brings the database up to date.
#   ./update.sh          compare with the match files already read, write only what is different (under a minute)
#   ./update.sh files    first read new match files (about 5 minutes)
#   ./update.sh grid     first ask GRID Open Access for new matches; the GRID key must be set in the terminal
#   ./update.sh new      only what GRID changed since the last good run: no files needed, for every night
set -euo pipefail
cd "$(dirname "$0")"; unset VIRTUAL_ENV
case "${1:-}" in "") exec uv run -q python sync.py;; files) exec uv run -q python sync.py --files;; grid) exec uv run -q python sync.py --grid;; new) exec uv run -q python grid_open_access_data_loading.py;; *) sed -n 2,6p "$0"; exit 1;; esac
