import random

import pytest

from val_scout.core.rules import habit
from val_scout.schemas.enums import Side
from val_scout.services import spots as sp
from val_scout.services.spots import Base, Cast, Place


@pytest.mark.parametrize(
    ("games", "of", "gap", "verdict"),
    [
        (4, 4, 15, "theirs"),  # 4 of 4 games and far above the league
        (4, 5, 15, "theirs"),  # 80% of games is the line
        (3, 3, 15, "seen"),  # only 3 games: not enough to call it a habit
        (4, 6, 15, "seen"),  # 67% of games
        (2, 10, 15, "standard"),  # under 40% of games
        (4, 4, 5, "standard"),  # the league does it as much: a standard lineup
        (0, 0, 0, "standard"),  # no games at all
    ],
)
def test_habit_rule(games: int, of: int, gap: int, verdict: str) -> None:
    assert habit(games, of, gap) == verdict


def test_a_late_spot_is_never_their_habit() -> None:
    assert habit(4, 4, 15, setup=False) == "seen"
    assert habit(2, 10, 15, setup=False) == "standard"


def casts(rows: list[tuple], sides: list[str] | None = None) -> list[Cast]:
    # rows: game_id, round, t, x, y, player_id, player, agent, ability
    sides = sides or ["attacker"] * len(rows)
    return [
        Cast("A", g, r, t, pid, side, ability, x, y, agent, player, "other")
        for (g, r, t, x, y, pid, player, agent, ability), side in zip(rows, sides, strict=True)
    ]


def test_peaks_take_the_busiest_cast_and_suppress_its_neighbours() -> None:
    xy = [(0.0, 0.0), (300.0, 0.0), (600.0, 0.0), (5000.0, 0.0), (5000.0, 10.0), (5000.0, 20.0)]
    # the middle cast reaches both ends
    assert sp.peaks(xy, [1, 2, 3, 4, 5, 6], 3) == [1, 3]
    assert sp.peaks(xy, [1, 1, 1, 4, 5, 6], 3) == [3]  # one round only near 0


def test_candidates_are_per_ability_and_order_free() -> None:
    rows = [(f"g{r}", r, 5.0, 100.0, 200.0, "p1", "one", "sova", "recon-bolt") for r in range(4)]
    rows += [(f"g{r}", r, 5.0, 100.0, 200.0, "p2", "two", "omen", "dark-cover") for r in range(3)]
    found = sp.candidates(casts(rows))
    assert [(c["ability"], c["agent"]) for c in found] == [
        ("dark-cover", "omen"),
        ("recon-bolt", "sova"),
    ]
    assert sp.candidates(casts(rows[::-1])) == found
    assert sp.candidates(casts(rows[:2])) == []  # under three rounds: no spot


def test_shares_count_hits_inside_the_agent_base_only() -> None:
    base = [Base("sova", "g1", r, "A", "attacker") for r in range(1, 5)]
    base += [Base("omen", "g1", r, "A", "attacker") for r in range(1, 3)]
    hits = {(0, "g1", 1, "A"), (0, "g1", 2, "A"), (0, "g9", 1, "A"), (1, "g1", 1, "A")}
    sova, omen, none = sp.shares(["sova", "omen", "viper"], hits, base)
    assert sova["rounds"] == {"x": 2, "n": 4, "unit": "rounds"}  # g9 is not a sova round
    assert sova["games"] == {"x": 1, "n": 1, "unit": "maps"}
    assert sova["evidence"] == [("g1", 1), ("g1", 2)]
    assert omen["rounds"] == {"x": 1, "n": 2, "unit": "rounds"}
    assert none["rounds"] == {"x": 0, "n": 0, "unit": "rounds"}


def test_spot_limit_applies_after_the_minimum_game_floor() -> None:
    single_game = [f"utility-{i}" for i in range(sp.TOP_SPOTS)]
    qualifying = "qualifying-utility"
    casts_found = [
        Cast(
            "T",
            "g1",
            r,
            5.0,
            "p",
            "defender",
            ability,
            float(i * 1000),
            0.0,
            "killjoy",
            "p",
            "placeable",
        )
        for i, ability in enumerate(single_game)
        for r in range(1, 9)
    ]
    casts_found += [
        Cast(
            "T", game, r, 5.0, "p", "defender", qualifying, 9000.0, 0.0, "killjoy", "p", "placeable"
        )
        for game in ("g1", "g2")
        for r in range(1, 4)
    ]
    base = [Base("killjoy", game, r, "T", "defender") for game in ("g1", "g2") for r in range(1, 9)]
    place = Place(casts_found, base, {"T": 16})

    found = sp.side_spots(
        place,
        "T",
        Side.defender,
        (-1000.0, 11000.0, -1000.0, 1000.0),
        dict.fromkeys([*single_game, qualifying], "placeable"),
    )

    assert [spot.ability for spot, _ in found] == [qualifying]


def test_describe_reads_casts_within_the_radius() -> None:
    rows = [
        ("g1", r, t, 100.0, 200.0, "p1", "one", "sova", "recon-bolt")
        for r, t in ((1, -5.0), (2, 10.0), (3, 30.0))
    ]
    rows.append(("g1", 4, 1.0, 900.0, 200.0, "p1", "one", "sova", "recon-bolt"))  # 8 m away
    sides = ["defender", "attacker", "defender", "attacker"]  # the far cast does not count
    (d,) = sp.describe(casts(rows, sides), [("recon-bolt", 100.0, 200.0)])
    assert d["side"] == "defender"  # both sides' casts: the side most casts here came from
    assert (d["uses"], d["buy_phase"], d["timed"], d["median_t"]) == (3, 1, 2, 20.0)
    assert d["early"] == {"x": 2, "n": 3, "unit": "casts"}
    assert d["players"] == [("one", 3)]


def test_peaks_break_ties_by_the_first_cast() -> None:
    assert sp.peaks([(0.0, 0.0), (100.0, 0.0), (200.0, 0.0)], [1, 2, 3], 3) == [0]


def test_grid_neighbours_equal_all_pairs() -> None:
    rng = random.Random(7)  # noqa: S311
    xy = [(rng.uniform(-900, 900), rng.uniform(-900, 900)) for _ in range(300)]
    xy += xy[:20]  # exact repeats and points on a square edge
    xy += [(350.0 * k, 350.0 * k) for k in range(-2, 3)]
    every = [[j for j, at in enumerate(xy) if sp.close(at, here, sp.UTILITY_RADIUS)] for here in xy]
    assert sp.neighbours(xy) == every
