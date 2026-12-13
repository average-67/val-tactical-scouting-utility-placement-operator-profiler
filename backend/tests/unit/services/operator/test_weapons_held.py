# The weapon switch's held rounds: both sides summed, and a hidden side hides the total.

from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Feature, Unit, Weapon, weapon_feature
from val_scout.schemas.operator import BySide
from val_scout.services.operator.operator import held_both, weapons_held


def rounds(x: int, n: int, *, hidden: bool = False) -> Rate:
    return Rate(x=x, n=n, unit=Unit.rounds, hidden=hidden)


def test_both_sides_add_up() -> None:
    got = held_both(BySide(attacker=rounds(3, 23), defender=rounds(0, 18)))
    assert (got.x, got.n, got.hidden) == (3, 41, False)


def test_a_hidden_side_hides_the_total_never_half_a_count() -> None:
    for hold in (
        BySide(attacker=rounds(0, 0, hidden=True), defender=rounds(4, 18)),
        BySide(attacker=rounds(5, 23), defender=rounds(0, 0, hidden=True)),
    ):
        got = held_both(hold)
        assert (got.x, got.n, got.hidden) == (0, 0, True)


def test_every_stored_weapon_is_listed_in_weapon_order() -> None:
    hold = {"attacker": rounds(1, 4).model_dump(), "defender": rounds(2, 6).model_dump()}
    stored = {weapon_feature(Feature.operator, w): {"hold": hold} for w in Weapon}
    del stored[weapon_feature(Feature.operator, Weapon.odin)]  # none stored: not listed
    got = weapons_held(lambda f: _full(stored.get(f)))
    assert [w.weapon for w in got] == [w for w in Weapon if w != Weapon.odin]
    assert all((w.held.x, w.held.n) == (3, 10) for w in got)


# a minimal stored Operator answer around a hold
def _full(body: dict | None) -> dict | None:
    if body is None:
        return None
    zero = rounds(0, 0).model_dump()
    return body | {
        "by_buy": {},
        "main_holder": None,
        **dict.fromkeys(
            (
                "changes_hands",
                "pickups",
                "pickups_precise",
                "won_with",
                "won_without",
                "opening_duels",
                "league_opening_duels",
            ),
            zero,
        ),
        "by_map": [],
    }
