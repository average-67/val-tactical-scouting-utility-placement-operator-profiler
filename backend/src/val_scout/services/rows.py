# The build database's kept team-games, shared by the team features and the export (export/keep.py):
# only team x map x event units of `MIN_GAMES` maps or more, so no window minus another gives back
# one game, each team-game once per window it falls in (all, its season, its event slug).
# shortcut: every cached read here and in the feature modules is kept per connection until the
# export clears it; fine for one export run, revisit if the services ever answer live requests

import re
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import String, cast, func, literal, select, union_all

from val_scout.core.floor import MIN_GAMES
from val_scout.core.windows import ALL
from val_scout.dao.build_schema import game_team, games, rosters

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable
    from datetime import datetime

    from sqlalchemy import ColumnElement, Connection, Subquery

UNIT = ("game_id", "team_id", "series_id", "map", "event", "won")


# the season is the year in the event's name, else the year the game started (UTC)
def _season(event: ColumnElement, started_at: ColumnElement) -> ColumnElement:
    year = func.nullif(func.regexp_extract(event, r"(20\d\d)", 1), "")
    started = cast(func.date_part("year", func.timezone("UTC", started_at)), String)
    return func.coalesce(year, started)


def _slug(event: ColumnElement) -> ColumnElement:
    return func.trim(func.regexp_replace(func.lower(event), "[^a-z0-9]+", "-", "g"), "-")


# the kept team-games, without windows
def units() -> Subquery:
    gt = game_team.c
    n = func.count().over(partition_by=(gt.team_id, gt.map, gt.event)).label("n")
    inner = select(*(gt[c] for c in UNIT), gt.started_at, n).subquery()
    return (
        select(*(inner.c[c] for c in (*UNIT, "started_at")))
        .where(inner.c.n >= MIN_GAMES)
        .subquery("units")
    )


# the kept team-games with a `window` column and its `label`: each row once per window
def kept() -> Subquery:
    u = units()
    cols = [u.c[c] for c in UNIT]
    season = _season(u.c.event, u.c.started_at)
    levels = ((literal(ALL), literal("All games")), (season, season), (_slug(u.c.event), u.c.event))
    return union_all(
        *(select(*cols, w.label("window"), label.label("label")) for w, label in levels)
    ).subquery("kept")


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "team"


def handle(name: str) -> str:
    return name.strip() or "player"


# Public keys from each ID's latest name, unique by ID order: a second "Cloud9" is "cloud9-2".
# `names` holds (ID, name, started at) rows; a row without a time counts as the oldest.
def public_keys(
    names: Iterable[tuple[str, str | None, datetime | None]], make: Callable[[str], str]
) -> dict[str, str]:
    found = sorted(((str(i), n, at) for i, n, at in names), key=lambda r: r[0])
    timed = sorted((r for r in found if r[2] is not None), key=lambda r: r[2], reverse=True)
    latest: dict[str, str | None] = {}
    for gid, name, _ in [*timed, *(r for r in found if r[2] is None)]:
        latest.setdefault(gid, name)
    keys: dict[str, str] = {}
    seen: dict[str, int] = {}
    for gid in sorted(latest):
        base = make(latest[gid] or "")
        seen[base] = seen.get(base, 0) + 1
        keys[gid] = base if seen[base] == 1 else f"{base}-{seen[base]}"
    return keys


# GRID team ID by team slug
@cache
def team_ids(conn: Connection) -> dict[str, str]:
    gt = game_team.c
    found = conn.execute(select(gt.team_id, gt.team_name, gt.started_at))
    return {key: gid for gid, key in public_keys(found, slug).items()}


# player handle by GRID player ID
@cache
def handles(conn: Connection) -> dict[str, str]:
    query = select(rosters.c.player_id, rosters.c.player_name, games.c.started_at).join_from(
        rosters, games, rosters.c.game_id == games.c.game_id, isouter=True
    )
    return public_keys(conn.execute(query), handle)
