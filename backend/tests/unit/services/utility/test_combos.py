from val_scout.dao.reads.events import NAN, Cast
from val_scout.schemas.enums import ComboKind
from val_scout.services.utility.combos import combos_of

FLASH, WALL, SMOKE, STALL = "flashpoint", "shear", "cascade", "incendiary"


def _round(*casts: tuple[float, str]) -> set[ComboKind]:
    where = (NAN,) * 5
    return combos_of([Cast(1, t, "attacker", 1, a, "ability 1", *where) for t, a in casts])


def test_a_flash_and_a_wall_within_three_seconds_are_a_combo_either_way_round() -> None:
    both = {ComboKind.flash_wall, ComboKind.flash_combo}
    assert _round((10.0, FLASH), (13.0, WALL)) == both
    assert _round((10.0, WALL), (7.0, FLASH)) == both
    assert _round((10.0, FLASH), (13.1, WALL)) == set()


def test_a_flash_and_a_smoke_are_a_combo_and_a_wall_and_a_smoke_are_not_a_flash_combo() -> None:
    assert _round((5.0, SMOKE), (6.0, FLASH)) == {ComboKind.flash_smoke, ComboKind.flash_combo}
    assert _round((5.0, SMOKE), (6.0, WALL)) == {ComboKind.wall_smoke}
    assert _round((5.0, STALL), (6.0, FLASH)) == set()


def test_two_flashes_within_two_seconds_are_a_chain_only_when_next_to_each_other() -> None:
    assert _round((5.0, FLASH), (7.0, FLASH)) == {ComboKind.flash_chain}
    assert _round((5.0, FLASH), (7.5, FLASH)) == set()
    assert _round((5.0, FLASH), (6.0, STALL), (30.0, FLASH)) == set()
