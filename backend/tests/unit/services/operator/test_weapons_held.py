# The weapon switch's held rounds: both sides summed.

from val_scout.core.evidence import Share
from val_scout.schemas.enums import Feature, Weapon, weapon_feature
from val_scout.schemas.operator import BySide
from val_scout.services.operator.holds import held_both, weapons_held


def rounds(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def test_both_sides_add_up() -> None:
    got = held_both(BySide(attacker=rounds(3, 23), defender=rounds(0, 18)))
    assert (got.count, got.total) == (3, 41)


def test_every_stored_weapon_is_listed_in_weapon_order() -> None:
    hold = {"attacker": rounds(1, 4).model_dump(), "defender": rounds(2, 6).model_dump()}
    stored = {weapon_feature(Feature.operator, w): {"hold": hold} for w in Weapon}
    del stored[weapon_feature(Feature.operator, Weapon.odin)]  # none stored: not listed
    got = weapons_held(lambda f: _full(stored.get(f)))
    assert [w.weapon for w in got] == [w for w in Weapon if w != Weapon.odin]
    assert all((w.held.count, w.held.total) == (3, 10) for w in got)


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
                "won_with",
                "won_without",
                "opening_duels",
                "league_opening_duels",
            ),
            zero,
        ),
        "by_map": [],
        "gun_buys": None,
        "league_hold": body["hold"],
        **dict.fromkeys(("league_gun_buys",), body["hold"]),
        **dict.fromkeys(("league_won_with", "league_won_without"), zero),
    }
