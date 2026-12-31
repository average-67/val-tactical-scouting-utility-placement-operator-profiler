from val_scout.dao.reads.events import NAN, Cast
from val_scout.evaluate.habits.utility_habits import count
from val_scout.schemas.enums import AccuracyKind
from val_scout.services.utility.stack import CastRound

FLASH, WALL, SMOKE = "flashpoint", "shear", "cascade"


def _round(number: int, *casts: tuple[float, str]) -> CastRound:
    where = (NAN,) * 5
    made = [Cast(number, t, "attacker", 1, a, "ability 1", *where) for t, a in casts]
    return CastRound(1, number, "attacker", made)


def test_combos_are_shares_of_rounds_with_utility_and_the_rest_of_all_rounds() -> None:
    rounds = [
        _round(1, (4.0, SMOKE)),
        _round(2, (10.0, FLASH), (11.0, WALL), (30.0, SMOKE)),
        _round(3, (5.0, FLASH), (6.5, FLASH)),
    ]
    assert count("lotus", rounds, 12) == {
        AccuracyKind.stacked_placeables: (0, 12),
        AccuracyKind.smoke_by_window: (1, 12),
        AccuracyKind.wall_flash_combo: (1, 3),
        AccuracyKind.flash_combos: (1, 3),
        AccuracyKind.flash_chain: (1, 3),
    }
