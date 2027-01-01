import pytest

from grid_loader.read.feed.damage import Hit
from grid_loader.read.feed.events import Kill, RoundFeed, Shot
from grid_loader.rows.rounds import big_gun, sidearm
from grid_loader.rows.timeline import _cause

KINDS = {"vandal": "rifle", "classic": "sidearm", "ghost": "sidearm", "melee": "melee"}


def _round(*shots: tuple[float, str, str | None]) -> RoundFeed:
    found = RoundFeed("g", 1, 0, "e", live_at=30)
    found.shots = [
        Shot("s", at, "a", "1", "b", "2", Hit(source, 50, part), None, None)
        for at, source, part in shots
    ]
    return found


def _kill(weapon: str | None) -> Kill:
    return Kill("k", 40, "a", "1", "b", "2", None, None, weapon, [])


def test_the_last_shot_with_the_gun_says_if_it_was_a_headshot() -> None:
    shots = (39.7, "vandal", "body"), (39.9, "vandal", "head"), (40, "ghost", "leg")
    assert _cause(_round(*shots), _kill("vandal")) == (None, True)
    assert _cause(_round(shots[0]), _kill("vandal")) == (None, False)
    assert _cause(_round((30, "vandal", "head")), _kill("vandal")) == (None, None)


def test_a_kill_without_a_gun_is_of_the_ability_that_hit_last() -> None:
    shots = (39.8, "paint-shells", None), (40, "unknown", None)
    assert _cause(_round(*shots), _kill(None)) == ("paint-shells", None)
    assert _cause(_round(), _kill(None)) == (None, None)


@pytest.mark.parametrize(
    ("items", "gun", "pistol"),
    [
        (["melee", "classic", "vandal"], "vandal", "classic"),
        (["classic", "ghost"], None, "ghost"),
        (["melee"], None, None),
    ],
)
def test_guns_are_told_apart_from_sidearms(
    items: list[str], gun: str | None, pistol: str | None
) -> None:
    assert (big_gun(items, KINDS), sidearm(items, KINDS)) == (gun, pistol)
