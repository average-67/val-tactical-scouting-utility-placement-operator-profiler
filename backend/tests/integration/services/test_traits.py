from typing import TYPE_CHECKING

from support.build_db import TANGO
from val_scout.core.evidence import Evidence
from val_scout.schemas.enums import TraitKey
from val_scout.services import rows, traits

if TYPE_CHECKING:
    from sqlalchemy import Connection


def _by_key(league: Connection, player: str, survived: Evidence) -> dict[TraitKey, tuple]:
    found = traits.build(league, TANGO, "all", player, survived)
    return {t.trait: (t.played.x, t.played.n, t.rank, t.evidence, t.test) for t in found}


def test_survival_is_the_rounds_a_player_was_not_killed_in(league: Connection) -> None:
    ace = next(i for i, name in rows.handles(league).items() if name == "Ace")
    found = _by_key(league, ace, Evidence.repeats)
    assert found[TraitKey.survived_per_round][:3] == (12, 16, None)
    assert found[TraitKey.survived_per_round][3:] == (Evidence.history, None)


def test_the_operator_survival_is_history_over_the_rounds_he_held_it(league: Connection) -> None:
    bee = next(i for i, name in rows.handles(league).items() if name == "Bee")
    found = _by_key(league, bee, Evidence.repeats)
    assert found[TraitKey.operator_survival] == (0, 3, None, Evidence.history, None)


def test_a_player_the_window_does_not_have_has_no_trait(league: Connection) -> None:
    assert traits.build(league, TANGO, "nope", "p1") == []
