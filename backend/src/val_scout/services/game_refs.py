from functools import cache
from typing import TYPE_CHECKING

from val_scout.dao.build_reads import history as history_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.common import GameRef
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlalchemy import Connection

SHOWN = 20  # refs on a row, newest first


# (game, team) -> its ref, over the kept maps whose opponent has a public slug
@per_run
@cache
def refs(conn: Connection) -> dict[tuple[str, str], GameRef]:
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    return {
        (r.game_id, r.team_id): GameRef(
            date=r.started_at.date().isoformat() if r.started_at else "",
            opponent=slugs[r.opp_id],
            map_no=r.game_number or 0,
        )
        for r in history_reads.maps(conn, rows.units(conn))
        if r.opp_id in slugs
    }


# the team's refs of some games, up to `SHOWN`, newest first (ties by opponent and map number)
def newest(found: dict[str, GameRef], games: Iterable[str]) -> list[GameRef]:
    picked = {found[g] for g in games if g in found}
    return sorted(picked, key=lambda r: (r.date, r.opponent, r.map_no), reverse=True)[:SHOWN]


def of_team(conn: Connection, team: str) -> dict[str, GameRef]:
    return {game: ref for (game, t), ref in refs(conn).items() if t == team}
