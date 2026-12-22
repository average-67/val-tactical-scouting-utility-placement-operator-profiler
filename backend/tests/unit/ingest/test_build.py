from typing import TYPE_CHECKING

from val_scout.ingest.build import pistols, release_map_names, team_round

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


def test_a_round_with_an_unknown_loadout_has_no_buy() -> None:
    game = {"game_id": "g1", "team_id": "A"}
    known = {2: 1_000, 3: 12_000, 4: 24_000, 5: None}
    tables = {
        "rounds": [r | {"decided": True} for r in rounds("g1", ["attacker"] * 6)],
        "game_team": [game | {"map": "lotus", "patch": None, "opp_id": "B"}],
        "loadouts": [
            game | {"round": r, "player_id": "p", "loadout": n, "sniper": None}
            for r, n in known.items()
        ],
    }
    buys = {r["round"]: r["buy"] for r in team_round(tables)}
    assert buys == {1: "pistol", 2: "eco", 3: "half", 4: "full", 5: None, 6: None}


def test_a_map_under_another_name_is_counted_as_itself() -> None:
    tables = {
        "games": [{"map": "plummet"}, {"map": "lotus"}, {"map": None}],
        "vetoes": [{"map": "heaven"}],
    }
    release_map_names(tables)
    assert [g["map"] for g in tables["games"]] == ["summit", "lotus", None]
    assert tables["vetoes"] == [{"map": "haven"}]
