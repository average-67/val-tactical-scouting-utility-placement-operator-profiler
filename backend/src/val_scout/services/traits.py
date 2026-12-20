from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.traits import Survival
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import TraitKey, Weapon
from val_scout.schemas.players import Trait
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

OPERATOR = "operator"


def _survival(conn: Connection, weapon: Weapon | None) -> dict[str, Survival]:
    out: dict[str, Survival] = {}
    for team, window, player, agent, rounds, died in round_reads.player_survival(
        conn, rows.kept(conn), weapon
    ):
        out.setdefault(window, Survival()).add(
            team, player, OPERATOR if weapon else agent, int(rounds) - int(died or 0), int(rounds)
        )
    return out


@per_run
@cache
def rounds_survived(conn: Connection) -> dict[str, Survival]:
    return _survival(conn, None)


@per_run
@cache
def operator_survived(conn: Connection) -> dict[str, Survival]:
    return _survival(conn, Weapon.operator)


def build(conn: Connection, team: str, window: str, player: str) -> list[Trait]:
    out = []
    for key, found in (
        (TraitKey.survived_per_round, rounds_survived(conn)),
        (TraitKey.operator_survival, operator_survived(conn)),
    ):
        field = found.get(window)
        if field is None or player not in field.players.get(team, {}):
            continue
        stood = field.standing(team, player, ranked=key == TraitKey.survived_per_round)
        out.append(
            Trait(
                trait=key,
                played=stood.rate,
                league=stood.league,
                rank=stood.rank,
                ranked=stood.of,
            )
        )
    return out
