# Keep MIN_GAMES maps per team x map x event, counted within one level, so windows nest and no
# window minus another exposes one game.
# Every cached read here and in the feature modules is kept per connection for one export run
# (`services/reads.py`).

import re
from datetime import UTC, datetime
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import (
    Integer,
    String,
    and_,
    case,
    cast,
    column,
    func,
    literal,
    or_,
    select,
    union_all,
    values,
)

from val_scout.core.floor import MIN_GAMES
from val_scout.core.last import LASTS, LastGame, LastRanges, last_key, plan_last
from val_scout.core.ranges import RangeGame, TeamRanges, plan
from val_scout.core.windows import ALL, OPP, OPPONENT, OPPONENT_BASES
from val_scout.dao.build_schema import game_team, games, loadouts, rosters
from val_scout.services.reads import per_run, stored

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Sequence

    from sqlalchemy import ColumnElement, Connection, Select, Subquery, Table

UNIT = ("game_id", "team_id", "series_id", "map", "event", "won")


def _season(event: ColumnElement, started_at: ColumnElement) -> ColumnElement:
    year = func.nullif(func.regexp_extract(event, r"(20\d\d)", 1), "")
    started = cast(func.date_part("year", func.timezone("UTC", started_at)), String)
    return func.coalesce(year, started)


def _slug(event: ColumnElement) -> ColumnElement:
    return func.trim(func.regexp_replace(func.lower(event), "[^a-z0-9]+", "-", "g"), "-")


@per_run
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
        used = {ALL, *map(last_key, LASTS), *reserved.get(team, set())}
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


def season_of(event: str | None, started_at: datetime | None) -> str:
    found = re.search(r"(20\d\d)", event or "")
    if found:
        return found.group(1)
    return str(started_at.astimezone(UTC).year) if started_at else ""


# team -> its patch ranges (core/ranges.py): from the raw tables, since `kept` is built on them. A
# team with a game of no patch gets none.
@per_run
@cache
def range_plan(conn: Connection) -> dict[str, TeamRanges]:
    gt, lo = game_team.c, loadouts.c
    keys = event_keys(conn)
    players: dict[tuple[str, str], set[str]] = {}
    for game, team, player in conn.execute(select(lo.game_id, lo.team_id, lo.player_id).distinct()):
        players.setdefault((game, team), set()).add(player)
    by_team: dict[str, list[RangeGame]] = {}
    unpatched: set[str] = set()
    query = select(gt.game_id, gt.team_id, gt.map, gt.event, gt.patch, gt.started_at)
    for game, team, m, event, patch, started in conn.execute(
        query.order_by(gt.game_id, gt.team_id)
    ):
        year = season_of(event, started)
        if not patch:
            unpatched.add(team)
            continue
        found = RangeGame(
            game,
            patch,
            (m, event or "", year),
            frozenset(players.get((game, team), ())),
            year,
            keys[team, event],
        )
        by_team.setdefault(team, []).append(found)
    out = {}
    for team, found in sorted(by_team.items()):
        if team in unpatched:
            continue
        # the windows that exist besides the ranges, with the games of each: a range with the same
        # games is their alias (the first of all, a season, an event names the set)
        names: dict[frozenset[str], str] = {frozenset(g.game for g in found): ALL}
        for s in sorted({g.season for g in found}):
            names.setdefault(frozenset(g.game for g in found if g.season == s), s)
        for e in sorted({g.event for g in found}):
            names.setdefault(frozenset(g.game for g in found if g.event == e), e)
        fixed = {
            frozenset(g.game for g in found if g.season == s) for s in {g.season for g in found}
        }
        fixed |= {
            frozenset(g.game for g in found if g.event == e) for e in {g.event for g in found}
        }
        fixed.add(frozenset(g.game for g in found))
        out[team] = plan(found, fixed, names)
    return out


class GameRow(NamedTuple):
    game: str
    series: str
    number: int | None
    map_name: str
    event: str | None
    started: datetime | None


# team -> its last-N windows (core/last.py), from the raw tables like `range_plan`; every valid map
# counts, ordered by its series' first start, then the series, then the map number
@per_run
@cache
def last_plan(conn: Connection) -> dict[str, LastRanges]:
    gt = game_team.c
    keys, ranges = event_keys(conn), range_plan(conn)
    found: dict[str, list[GameRow]] = {}
    query = select(
        gt.game_id, gt.team_id, gt.series_id, gt.game_number, gt.map, gt.event, gt.started_at
    )
    for game, team, series, number, m, event, started in conn.execute(
        query.order_by(gt.team_id, gt.game_id)
    ):
        found.setdefault(team, []).append(GameRow(game, series, number, m, event, started))
    oldest = datetime.min.replace(tzinfo=UTC)
    out = {}
    for team, mine in sorted(found.items()):
        # a series starts at its earliest known map start; undated ones count only when none is
        began: dict[str, datetime] = {}
        for r in mine:
            if r.started is not None:
                began[r.series] = min(began.get(r.series, r.started), r.started)
        for r in mine:
            began.setdefault(r.series, oldest)
        mine.sort(key=lambda r: (began[r.series], r.series, r.number or 0, r.game))
        games = [
            LastGame(r.game, (r.map_name, r.event or "", season_of(r.event, r.started)))
            for r in mine
        ]
        fixed = {frozenset(g.game for g in games)}
        tr = ranges.get(team)
        fixed |= {s.games for s in tr.served.values()} if tr else set()
        fixed |= _levels(team, mine, keys)
        out[team] = plan_last(games, fixed)
    return out


# the games of each season and each event of one team, as sets
def _levels(
    team: str, mine: list[GameRow], keys: dict[tuple[str, str | None], str]
) -> set[frozenset[str]]:
    seasons: dict[str, set[str]] = {}
    events: dict[str, set[str]] = {}
    for r in mine:
        seasons.setdefault(season_of(r.event, r.started), set()).add(r.game)
        events.setdefault(keys[team, r.event], set()).add(r.game)
    return {frozenset(g) for g in (*seasons.values(), *events.values())}


# the window a team's league figures are read in: a last-N window compares with the league of the
# latest season its maps fall in (other teams' last N maps are not the same stretch of games)
def league_window(conn: Connection, team: str, window: str) -> str:
    found = last_plan(conn).get(team)
    return found.seasons.get(window, window) if found else window


def _last_level(conn: Connection, cols: Sequence[ColumnElement]) -> list[Select]:
    gt = game_team.c
    served = [
        (t, k, g)
        for t, p in sorted(last_plan(conn).items())
        for k, games_ in sorted(p.served.items())
        for g in sorted(games_)
    ]
    if not served:
        return []
    found = values(
        column("team_id", String),
        column("window", String),
        column("game_id", String),
        name="lasts",
    ).data(served)
    joined = game_team.join(
        found, and_(gt.team_id == found.c.team_id, gt.game_id == found.c.game_id)
    )
    query = select(
        *cols,
        gt.started_at,
        found.c.window.label("window"),
        func.concat("Last ", func.regexp_extract(found.c.window, r"(\d+)", 1), " maps").label(
            "label"
        ),
        literal("last").label("kind"),
    )
    return [query.select_from(joined)]


def _range_level(conn: Connection, cols: Sequence[ColumnElement]) -> list[Select]:
    gt, found = game_team.c, range_plan(conn)
    served = [(t, k, s) for t, p in sorted(found.items()) for k, s in sorted(p.served.items())]
    if not served:
        return []
    ranges = values(
        column("team_id", String),
        column("window", String),
        column("kind", String),
        column("season", String),
        column("event", String),
        column("lo", Integer),
        column("hi", Integer),
        name="ranges",
    ).data(
        [
            (
                t,
                k,
                s.kind,
                s.base if s.kind == "season_range" else "",
                s.base if s.kind == "event_range" else "",
                s.lo,
                s.hi,
            )
            for t, k, s in served
        ]
    )
    order = values(
        column("team_id", String),
        column("patch", String),
        column("idx", Integer),
        name="patch_order",
    ).data([(t, p, i) for t, tr in sorted(found.items()) for i, p in enumerate(tr.patches)])
    r, o = ranges.c, order.c
    joined = game_team.join(order, and_(gt.team_id == o.team_id, gt.patch == o.patch)).join(
        ranges, and_(gt.team_id == r.team_id, o.idx.between(r.lo, r.hi))
    )
    inside = and_(
        or_(r.season == "", _season(gt.event, gt.started_at) == r.season),
        or_(r.event == "", _event_key(conn, gt.team_id, gt.event) == r.event),
    )
    query = select(
        *cols,
        gt.started_at,
        r.window.label("window"),
        r.window.label("label"),
        r.kind.label("kind"),
    )
    return [query.select_from(joined).where(inside)]


@per_run
@cache
def windows(conn: Connection) -> Table:
    gt = game_team.c
    cols = [gt[c] for c in UNIT]
    season = _season(gt.event, gt.started_at)
    levels = (
        (literal(ALL), literal("All games"), literal("all")),
        (season, season, literal("season")),
        (_event_key(conn, gt.team_id, gt.event), gt.event, literal("event")),
    )
    plain = union_all(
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
        *_range_level(conn, cols),
        *_last_level(conn, cols),
    ).subquery("plain")
    return stored(conn, "run_windows", union_all(select(plain), *_opponent_level(conn, plain)))


# each game of all, a season and the meta window again, in the window of its opponent
def _opponent_level(conn: Connection, plain: Subquery) -> list[Select]:
    slugs = {gid: key for key, gid in team_ids(conn).items()}
    if not slugs:
        return []
    names = values(column("opp_id", String), column("slug", String), name="opponents").data(
        sorted(slugs.items())
    )
    gt = game_team.c
    p = plain.c
    joined = plain.join(game_team, and_(p.game_id == gt.game_id, p.team_id == gt.team_id)).join(
        names, names.c.opp_id == gt.opp_id
    )
    cols = [p[c] for c in (*UNIT, "started_at")]
    query = select(
        *cols,
        func.concat(p.window, OPP, names.c.slug).label("window"),
        p.label.label("label"),
        literal(OPPONENT).label("kind"),
    )
    return [query.select_from(joined).where(p.kind.in_(sorted(OPPONENT_BASES)))]


@per_run
@cache
def kept(conn: Connection) -> Table:
    w = windows(conn)
    cols = (*UNIT, "started_at", "window", "label", "kind")
    # per season too: an event without a year can span two, and a slice of one map would show
    year = _season(w.c.event, w.c.started_at)
    n = (
        func.count()
        .over(partition_by=(w.c.team_id, w.c.map, w.c.event, year, w.c.window))
        .label("n")
    )
    inner = select(*(w.c[c] for c in cols), n).subquery()
    return stored(
        conn, "run_kept", select(*(inner.c[c] for c in cols)).where(inner.c.n >= MIN_GAMES)
    )


@per_run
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


class NameRow(NamedTuple):
    id: str
    name: str | None
    at: datetime | None


# Public keys from each ID's latest name, unique by ID order: a second "Cloud9" is "cloud9-2".
# `names` holds (ID, name, started at) rows; a row without a time counts as the oldest.
def public_keys(
    names: Iterable[tuple[str, str | None, datetime | None]], make: Callable[[str], str]
) -> dict[str, str]:
    found = sorted((NameRow(str(i), n, at) for i, n, at in names), key=lambda r: r.id)
    timed = sorted((r for r in found if r.at is not None), key=lambda r: r.at, reverse=True)
    latest: dict[str, str | None] = {}
    for gid, name, _ in [*timed, *(r for r in found if r.at is None)]:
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


@per_run
@cache
def team_ids(conn: Connection) -> dict[str, str]:
    gt = game_team.c
    found = conn.execute(select(gt.team_id, gt.team_name, gt.started_at))
    return {key: gid for gid, key in public_keys(found, slug).items()}


@per_run
@cache
def handles(conn: Connection) -> dict[str, str]:
    query = select(rosters.c.player_id, rosters.c.player_name, games.c.started_at).join_from(
        rosters, games, rosters.c.game_id == games.c.game_id, isouter=True
    )
    return public_keys(conn.execute(query), handle)
