# Keep MIN_GAMES maps per team x map x event, counted within one level, so windows nest and no
# window minus another exposes one game.
# shortcut: every cached read here and in the feature modules is kept per connection until the
# export clears it; fine for one export run, revisit if the services ever answer live requests

import re
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import String, and_, case, cast, func, literal, select, union_all

from val_scout.core.floor import MIN_GAMES
from val_scout.core.windows import ALL
from val_scout.dao.build_schema import game_team, games, rosters

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable
    from datetime import datetime

    from sqlalchemy import ColumnElement, Connection, Subquery

UNIT = ("game_id", "team_id", "series_id", "map", "event", "won")


def _season(event: ColumnElement, started_at: ColumnElement) -> ColumnElement:
    year = func.nullif(func.regexp_extract(event, r"(20\d\d)", 1), "")
    started = cast(func.date_part("year", func.timezone("UTC", started_at)), String)
    return func.coalesce(year, started)


def _slug(event: ColumnElement) -> ColumnElement:
    return func.trim(func.regexp_replace(func.lower(event), "[^a-z0-9]+", "-", "g"), "-")


@cache
def event_keys(conn: Connection) -> dict[tuple[str, str | None], str]:
    gt = game_team.c
    season = _season(gt.event, gt.started_at)
    found = conn.execute(select(gt.team_id, gt.event, season).distinct())
    events: dict[str, set[str | None]] = {}
    reserved: dict[str, set[str]] = {}
    for team, event, year in found:
        events.setdefault(team, set()).add(event)
        if year is not None:
            reserved.setdefault(team, set()).add(year)
    keys = {}
    for team, names in events.items():
        used = {ALL, *reserved.get(team, set())}
        for event in sorted(names, key=lambda name: (name is not None, name or "")):
            base = slug(event or "")
            key, suffix = base, 2
            while key in used:
                key = f"{base}-{suffix}"
                suffix += 1
            keys[team, event] = key
            used.add(key)
    return keys


def _event_key(conn: Connection, team: ColumnElement, event: ColumnElement) -> ColumnElement:
    keys = event_keys(conn)
    whens = [
        (and_(team == t, event.is_(None) if name is None else event == name), key)
        for (t, name), key in sorted(keys.items(), key=lambda item: (item[0][0], item[0][1] or ""))
    ]
    return case(*whens, else_=_slug(event)) if whens else _slug(event)


@cache
def windows(conn: Connection) -> Subquery:
    gt = game_team.c
    cols = [gt[c] for c in UNIT]
    season = _season(gt.event, gt.started_at)
    levels = (
        (literal(ALL), literal("All games"), literal("all")),
        (season, season, literal("season")),
        (_event_key(conn, gt.team_id, gt.event), gt.event, literal("event")),
    )
    return union_all(
        *(
            select(
                *cols,
                gt.started_at,
                w.label("window"),
                label.label("label"),
                kind.label("kind"),
            )
            for w, label, kind in levels
        )
    ).subquery("windows")


@cache
def kept(conn: Connection) -> Subquery:
    w = windows(conn)
    cols = (*UNIT, "started_at", "window", "label", "kind")
    n = func.count().over(partition_by=(w.c.team_id, w.c.map, w.c.event, w.c.kind)).label("n")
    inner = select(*(w.c[c] for c in cols), n).subquery()
    return select(*(inner.c[c] for c in cols)).where(inner.c.n >= MIN_GAMES).subquery("kept")


@cache
def units(conn: Connection) -> Subquery:
    k = kept(conn)
    return (
        select(*(k.c[c] for c in UNIT), k.c.started_at).where(k.c.window == ALL).subquery("units")
    )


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
    used: set[str] = set()
    for gid in sorted(latest):
        base = make(latest[gid] or "")
        number = seen.get(base, 0) + 1
        key = base if number == 1 else f"{base}-{number}"
        while key in used:
            number += 1
            key = f"{base}-{number}"
        seen[base] = number
        used.add(key)
        keys[gid] = key
    return keys


@cache
def team_ids(conn: Connection) -> dict[str, str]:
    gt = game_team.c
    found = conn.execute(select(gt.team_id, gt.team_name, gt.started_at))
    return {key: gid for gid, key in public_keys(found, slug).items()}


@cache
def handles(conn: Connection) -> dict[str, str]:
    query = select(rosters.c.player_id, rosters.c.player_name, games.c.started_at).join_from(
        rosters, games, rosters.c.game_id == games.c.game_id, isouter=True
    )
    return public_keys(conn.execute(query), handle)
