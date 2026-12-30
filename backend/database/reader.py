"""Reads the matches of one night with the app's own reader. What it learns from older matches comes from the database."""

from config import BUILD, OPEN_ACCESS, TITLE
from pg import patches
from val_scout.dao import build_store
from val_scout.ingest.build import (
    MERGED_SORT,
    open_access_rows,
    ordered,
    release_map_names,
    table_rows,
)
from val_scout.ingest.open_access import fill_patches
from val_scout.ingest.overlap import OverlapCheck
from val_scout.ingest.players import join_players, same_players
from val_scout.ingest.teams import liquipedia_names, rename, split_academies


def read_new() -> None:
    tables = open_access_rows(OPEN_ACCESS / TITLE, set(), OverlapCheck())
    split_academies(tables)
    rename(tables, liquipedia_names(), {})
    join_players(tables, same_players(tables["rosters"]))
    release_map_names(tables)
    if any(g["patch"] is None for g in tables["games"]):
        fill_patches(tables, patches())
    build_store.write(
        {name: table_rows(name, ordered(rows, MERGED_SORT[name])) for name, rows in tables.items()},
        BUILD,
    )
