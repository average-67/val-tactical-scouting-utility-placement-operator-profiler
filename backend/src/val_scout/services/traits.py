from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.traits import Standing, Survival
from val_scout.core.windows import facing
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Weapon
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

OPERATOR = "operator"


def _survival(conn: Connection, weapon: Weapon) -> dict[str, Survival]:
    out: dict[str, Survival] = {}
    for team, window, player, _, rounds, died in round_reads.player_survival(
        conn, rows.counted(conn), weapon
    ):
        out.setdefault(window, Survival()).add(
            team, player, OPERATOR, int(rounds) - int(died or 0), int(rounds)
        )
    return out


@per_run
@cache
def operator_survived(conn: Connection) -> dict[str, Survival]:
    return _survival(conn, Weapon.operator)


def operator_survival(conn: Connection, team: str, window: str, player: str) -> Standing | None:
    field = operator_survived(conn).get(window)
    if field is None or player not in field.players.get(team, {}):
        return None
    return field.standing(team, player, operator_survived(conn).get(facing(window, team)))
