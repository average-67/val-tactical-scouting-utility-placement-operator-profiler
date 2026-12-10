from typing import TYPE_CHECKING

from val_scout.ingest.build import pistols

if TYPE_CHECKING:
    from collections.abc import Sequence


def rounds(game: str, sides: Sequence[str | None]) -> list[dict]:
    return [
        {"game_id": game, "team_id": "A", "round": r, "side": s} for r, s in enumerate(sides, 1)
    ]


def test_pistols_are_round_one_and_the_first_round_after_the_side_change() -> None:
    regular = ["attacker"] * 12 + ["defender"] * 12 + ["attacker", "defender"]
    short = [None, "defender", "defender", "attacker", "attacker", "defender"]  # swap at 4
    marked = pistols(rounds("g1", regular) + rounds("g2", short)[::-1])
    assert sorted(marked) == [("g1", "A", 1), ("g1", "A", 13), ("g2", "A", 1), ("g2", "A", 4)]


def test_a_game_without_a_side_change_has_one_pistol() -> None:
    assert pistols(rounds("g1", ["attacker"] * 5)) == {("g1", "A", 1)}
