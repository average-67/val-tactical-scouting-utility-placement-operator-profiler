# The kept rule in SQL: every game of a team once per window, the windows with MIN_GAMES maps,
# and the raw rows the public keys and the patch and last-N plans are made from.

from typing import TYPE_CHECKING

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
from val_scout.core.windows import ALL, OPP, OPPONENT, OPPONENT_BASES
from val_scout.dao.build_schema import game_team, games, loadouts, rosters
from val_scout.dao.run_cache import stored

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import ColumnElement, Connection, CursorResult, Select, Subquery, Table

    from val_scout.core.last import LastRanges
    from val_scout.core.ranges import TeamRanges

UNIT = ("game_id", "team_id", "series_id", "map", "event", "won")


def season_sql(event: ColumnElement, started_at: ColumnElement) -> ColumnElement:
    year = func.nullif(func.regexp_extract(event, r"(20\d\d)", 1), "")
    started = cast(func.date_part("year", func.timezone("UTC", started_at)), String)
    return func.coalesce(year, started)


def _slug(event: ColumnElement) -> ColumnElement:
    return func.trim(func.regexp_replace(func.lower(event), "[^a-z0-9]+", "-", "g"), "-")


def team_events(conn: Connection) -> CursorResult:
    gt = game_team.c
    return conn.execute(
        select(gt.team_id, gt.event, season_sql(gt.event, gt.started_at)).distinct()
    )


def game_players(conn: Connection) -> CursorResult:
    lo = loadouts.c
    return conn.execute(select(lo.game_id, lo.team_id, lo.player_id).distinct())


def range_games(conn: Connection) -> CursorResult:
    gt = game_team.c
    query = select(gt.game_id, gt.team_id, gt.map, gt.event, gt.patch, gt.started_at)
    return conn.execute(query.order_by(gt.game_id, gt.team_id))


def last_games(conn: Connection) -> CursorResult:
    gt = game_team.c
    query = select(
        gt.game_id, gt.team_id, gt.series_id, gt.game_number, gt.map, gt.event, gt.started_at
    )
    return conn.execute(query.order_by(gt.team_id, gt.game_id))


def _event_key(
    keys: dict[tuple[str, str | None], str], team: ColumnElement, event: ColumnElement
) -> ColumnElement:
    whens = [
        (and_(team == t, event.is_(None) if name is None else event == name), key)
        for (t, name), key in sorted(keys.items(), key=lambda item: (item[0][0], item[0][1] or ""))
    ]
    return case(*whens, else_=_slug(event)) if whens else _slug(event)


def _last_level(lasts: dict[str, LastRanges], cols: Sequence[ColumnElement]) -> list[Select]:
    gt = game_team.c
    served = [
        (t, k, g)
        for t, p in sorted(lasts.items())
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


def _range_level(
    keys: dict[tuple[str, str | None], str],
    found: dict[str, TeamRanges],
    cols: Sequence[ColumnElement],
) -> list[Select]:
    gt = game_team.c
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
        or_(r.season == "", season_sql(gt.event, gt.started_at) == r.season),
        or_(r.event == "", _event_key(keys, gt.team_id, gt.event) == r.event),
    )
    query = select(
        *cols,
        gt.started_at,
        r.window.label("window"),
        r.window.label("label"),
        r.kind.label("kind"),
    )
    return [query.select_from(joined).where(inside)]


# `keys`, `ranges`, `lasts` and `slugs` are the plans and public keys the windows are made from
def windows(
    conn: Connection,
    keys: dict[tuple[str, str | None], str],
    ranges: dict[str, TeamRanges],
    lasts: dict[str, LastRanges],
    slugs: dict[str, str],
) -> Table:
    gt = game_team.c
    cols = [gt[c] for c in UNIT]
    season = season_sql(gt.event, gt.started_at)
    levels = (
        (literal(ALL), literal("All games"), literal("all")),
        (season, season, literal("season")),
        (_event_key(keys, gt.team_id, gt.event), gt.event, literal("event")),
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
        *_range_level(keys, ranges, cols),
        *_last_level(lasts, cols),
    ).subquery("plain")
    return stored(conn, "run_windows", union_all(select(plain), *_opponent_level(plain, slugs)))


# each game of all, a season and the meta window again, in the window of its opponent
def _opponent_level(plain: Subquery, team_ids: dict[str, str]) -> list[Select]:
    slugs = {gid: key for key, gid in team_ids.items()}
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


def kept(conn: Connection, w: Table) -> Table:
    cols = (*UNIT, "started_at", "window", "label", "kind")
    # per season too: an event without a year can span two, and a slice of one map would show
    year = season_sql(w.c.event, w.c.started_at)
    n = (
        func.count()
        .over(partition_by=(w.c.team_id, w.c.map, w.c.event, year, w.c.window))
        .label("n")
    )
    inner = select(*(w.c[c] for c in cols), n).subquery()
    return stored(
        conn, "run_kept", select(*(inner.c[c] for c in cols)).where(inner.c.n >= MIN_GAMES)
    )


def units(k: Table) -> Subquery:
    return (
        select(*(k.c[c] for c in UNIT), k.c.started_at).where(k.c.window == ALL).subquery("units")
    )


def team_names(conn: Connection) -> CursorResult:
    gt = game_team.c
    return conn.execute(select(gt.team_id, gt.team_name, gt.started_at))


def player_names(conn: Connection) -> CursorResult:
    query = select(rosters.c.player_id, rosters.c.player_name, games.c.started_at).join_from(
        rosters, games, rosters.c.game_id == games.c.game_id, isouter=True
    )
    return conn.execute(query)
