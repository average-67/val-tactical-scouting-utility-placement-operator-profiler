from typing import TYPE_CHECKING

from support.build_db import TANGO
from val_scout.services import rows, traits

if TYPE_CHECKING:
    from sqlalchemy import Connection


def _handle(league: Connection, name: str) -> str:
    return next(i for i, n in rows.handles(league).items() if n == name)


def test_the_operator_survival_is_the_rounds_he_was_not_killed_in_while_holding_it(
    league: Connection,
) -> None:
    found = traits.operator_survival(league, TANGO, "all", _handle(league, "Bee"))
    assert found is not None
    assert (found.rate.count, found.rate.total) == (0, 3)


def test_a_player_who_never_held_it_or_a_window_the_team_lacks_has_none(
    league: Connection,
) -> None:
    assert traits.operator_survival(league, TANGO, "all", _handle(league, "Cid")) is None
    assert traits.operator_survival(league, TANGO, "nope", "p1") is None
