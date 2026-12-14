from val_scout.core.points import Point
from val_scout.export.near import near_casts
from val_scout.services.spots.build import Place
from val_scout.services.spots.cluster import Cast


def cast(team: str, rnd: int, ability: str, side: str, x: float, *, game: str = "g1") -> Cast:
    return Cast(team, game, rnd, 5.0, "p", side, ability, x, 0.0, "agent", None, "other")


# a near count under 8 casts can point at one round: only abilities cast 8+ times are listed
def test_near_casts_list_each_opponent_on_attack_within_8_m_from_8_casts() -> None:
    found = [
        *[
            cast("B", r, "flash", "attacker", 100.0 * (r % 7), game="g1" if r < 5 else "g2")
            for r in range(1, 9)
        ],
        *[cast("B", r, "smoke", "attacker", 0.0) for r in (1, 2, 3)],
        cast("B", 4, "flash", "defender", 0.0),  # defense
        cast("B", 5, "flash", "attacker", 900.0),  # 9 m off
        *[cast("A", r, "dart", "attacker", 0.0) for r in range(9)],
    ]
    near = near_casts(
        Place(casts=found, base=[], rounds={}), {"A": [Point(0.0, 0.0), Point(5000.0, 5000.0)]}
    )
    assert set(near) == {("A", "B")}  # never the team itself
    first, second = near["A", "B"]
    assert [(c.ability, c.count.x) for c in first] == [("flash", 8)]  # 3 smokes are too few
    assert second == []


# the list is ranked by how much of the opponent's casts of the ability fall there (x/n), not by x
def test_near_casts_rank_by_the_share_of_the_ability_cast_there() -> None:
    found = [
        *[cast("B", r, "flash", "attacker", 0.0, game=f"g{r % 3}") for r in range(12)],
        *[cast("B", r, "flash", "attacker", 5000.0, game=f"g{r % 3}") for r in range(88)],
        *[cast("B", r, "smoke", "attacker", 0.0, game=f"g{r % 3}") for r in range(8)],
    ]

    near = near_casts(Place(casts=found, base=[], rounds={}), {"A": [Point(0.0, 0.0)]})

    assert [(c.ability, c.count.x, c.count.n) for c in near["A", "B"][0]] == [
        ("smoke", 8, 8),
        ("flash", 12, 100),
    ]


def test_near_casts_require_two_games_of_support_before_ranking_of_support_before_ranking() -> None:
    found = [
        *[cast("B", r, "flash", "attacker", 0.0, game="g1") for r in range(8)],
        *[
            cast("B", r, "smoke", "attacker", 0.0, game=game)
            for game in ("g2", "g3")
            for r in range(4)
        ],
    ]

    near = near_casts(Place(casts=found, base=[], rounds={}), {"A": [Point(0.0, 0.0)]})

    assert [(c.ability, c.count.x) for c in near["A", "B"][0]] == [("smoke", 8)]
