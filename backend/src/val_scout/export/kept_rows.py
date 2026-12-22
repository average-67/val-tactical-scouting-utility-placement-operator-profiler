from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.windows import OPPONENT
from val_scout.dao.build_reads import kept as kept_reads
from val_scout.dao.run_cache import per_run
from val_scout.services import rows

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import Connection


class Kept(NamedTuple):
    team: str
    game: str
    map: str
    window: str
    label: str
    kind: str


class KeptGame(NamedTuple):
    team: str
    game: str
    series: str
    name: str
    started_at: datetime | None
    won: bool | None


class KeptRoster(NamedTuple):
    team: str
    game: str
    map: str
    player: str
    agent: str | None


def _slugs(conn: Connection) -> dict[str, str]:
    return {gid: team for team, gid in rows.team_ids(conn).items()}


@per_run
@cache
def page_teams(conn: Connection) -> frozenset[str] | None:
    ids = rows.page_team_ids(conn)
    slugs = _slugs(conn)
    return None if ids is None else frozenset(slugs[t] for t in ids if t in slugs)


def _paged[T: tuple](found: list[T], conn: Connection) -> list[T]:
    page = page_teams(conn)
    return found if page is None else [r for r in found if r[0] in page]


def _kept(conn: Connection) -> list[Kept]:
    k, slugs = rows.kept(conn), _slugs(conn)
    return _paged(
        [
            Kept(slugs[t], g, m, w, lb, kind)
            for t, g, m, w, lb, kind in kept_reads.kept_rows(conn, k)
        ],
        conn,
    )


@per_run
@cache
def windows(conn: Connection) -> list[Kept]:
    return [k for k in _kept(conn) if k.kind != OPPONENT]


@per_run
@cache
def opponent_windows(conn: Connection) -> list[Kept]:
    return [k for k in _kept(conn) if k.kind == OPPONENT]


@per_run
@cache
def team_games(conn: Connection) -> list[KeptGame]:
    u, slugs = rows.units(conn), _slugs(conn)
    found = [KeptGame(slugs[t], *rest) for t, *rest in kept_reads.team_games(conn, u)]
    return _paged(found, conn)


# each row: team, started_at, series, won, event
def team_series(conn: Connection) -> list[tuple[str, datetime | None, str, bool | None, str]]:
    u, slugs = rows.units(conn), _slugs(conn)
    return _paged([(slugs[t], *rest) for t, *rest in kept_reads.team_series(conn, u)], conn)


@per_run
@cache
def team_rosters(conn: Connection) -> list[KeptRoster]:
    u, slugs, names = rows.units(conn), _slugs(conn), rows.handles(conn)
    return _paged(
        [
            KeptRoster(slugs[t], g, m, names.get(p, p), agent)
            for t, g, m, p, agent in kept_reads.team_rosters(conn, u)
        ],
        conn,
    )


# a window label, never a date; every answer counts games up to it
def data_cut(conn: Connection) -> str:
    return kept_reads.latest_event(conn) or ""
