# Keep MIN_GAMES maps per team x map x event, counted within one level, so windows nest and no
# window minus another exposes one game.
# shortcut: every cached read here and in the feature modules is kept per connection until the
# export clears it; fine for one export run, revisit if the services ever answer live requests

import re
from collections import Counter
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import String, and_, case, cast, func, literal, or_, select, union_all

from val_scout.core.floor import MIN_GAMES
from val_scout.core.windows import ALL, META_MAPS, patch_key, patch_version
from val_scout.dao.build_schema import game_team, games, loadouts, rosters

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Sequence
    from datetime import datetime

    from sqlalchemy import ColumnElement, Connection, Select, Subquery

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


# A unit (team x map x event x season: an event without a year can span two) is all in the meta
# window, all out of it, or 2+ maps each side, so the meta window and any other window differ by
# 0 or 2+ maps in every unit.
def _splits_well(inside: int, total: int) -> bool:
    return inside in {0, total} or MIN_GAMES <= inside <= total - MIN_GAMES


# team -> (meta key, its patches): the latest patches until META_MAPS kept maps, widened by a patch
# while a unit, or one player's maps in a unit (player rows count them per window), would split
# badly; no entry under META_MAPS maps
@cache
def meta_patches(conn: Connection) -> dict[str, tuple[str, list[str]]]:
    gt, lo = game_team.c, loadouts.c
    season = _season(gt.event, gt.started_at)
    players: dict[tuple[str, str], set[str]] = {}
    for game, team, player in conn.execute(select(lo.game_id, lo.team_id, lo.player_id).distinct()):
        players.setdefault((game, team), set()).add(player)
    # a cut is (unit, None) for the unit's maps or (unit, player) for one player's maps in it
    by_team: dict[str, list[tuple[list[tuple], str | None]]] = {}
    query = select(gt.game_id, gt.team_id, gt.map, gt.event, season, gt.patch)
    for game, team, m, event, year, patch in conn.execute(query):
        unit = (m, event, year)
        cuts = [(unit, None), *((unit, p) for p in players.get((game, team), ()))]
        by_team.setdefault(team, []).append((cuts, patch))
    out = {}
    for team, found in by_team.items():
        total = Counter(cut for cuts, _ in found for cut in cuts)
        meta_units = {u for (u, p), n in total.items() if p is None and n >= MIN_GAMES}
        newest = sorted({p for _, p in found if p}, key=patch_version, reverse=True)
        for first in newest:
            span = [p for p in newest if patch_version(p) >= patch_version(first)]
            inside = Counter(
                c for cuts, p in found if p in span for c in cuts if c[0] in meta_units
            )
            if sum(inside[u, None] for u in meta_units) >= META_MAPS and all(
                _splits_well(inside[c], n) for c, n in total.items() if c[0] in meta_units
            ):
                out[team] = (patch_key(first, newest[0]), span)
                break
    return out


def _meta_level(conn: Connection, cols: Sequence[ColumnElement]) -> list[Select]:
    gt, found = game_team.c, meta_patches(conn)
    if not found:
        return []
    key = case(*((gt.team_id == t, k) for t, (k, _) in sorted(found.items())))
    inside = or_(*(and_(gt.team_id == t, gt.patch.in_(ps)) for t, (_, ps) in found.items()))
    meta = select(*cols, gt.started_at, key.label("window"), key.label("label"), literal("meta"))
    return [meta.where(inside)]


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
        ),
        *_meta_level(conn, cols),
    ).subquery("windows")


@cache
def kept(conn: Connection) -> Subquery:
    w = windows(conn)
    cols = (*UNIT, "started_at", "window", "label", "kind")
    # per season too: an event without a year can span two, and a slice of one map would show
    year = _season(w.c.event, w.c.started_at)
    n = func.count().over(partition_by=(w.c.team_id, w.c.map, w.c.event, year, w.c.kind)).label("n")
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
