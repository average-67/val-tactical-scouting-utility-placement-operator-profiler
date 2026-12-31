import math
import random

import pytest

from val_scout.core.map.points import Point
from val_scout.core.numbers.evidence import Share
from val_scout.core.rules import habit
from val_scout.services.spots import cluster as cl
from val_scout.services.spots.cluster import UTILITY_RADIUS, AbilityPoint, Base, Cast
from val_scout.services.spots.shares import NONE, Shares, played_index, shares, shares_of


@pytest.mark.parametrize(
    ("games", "of", "gap", "verdict"),
    [
        (4, 4, 15, "theirs"),
        (4, 5, 15, "theirs"),
        (3, 3, 15, "seen"),
        (4, 6, 15, "seen"),
        (2, 10, 15, "standard"),
        (4, 4, 5, "standard"),
        (0, 0, 0, "standard"),
    ],
)
def test_habit_rule(games: int, of: int, gap: int, verdict: str) -> None:
    assert habit(games, of, gap) == verdict


def test_a_late_spot_is_never_their_habit() -> None:
    assert habit(4, 4, 15, setup=False) == "seen"
    assert habit(2, 10, 15, setup=False) == "standard"


def cast(game: int, number: int, ability: str, at: Point, agent: str = "sova") -> Cast:
    return Cast("A", game, number, 5.0, 1, "attacker", ability, *at, agent, "recon")


def close(a: Point, b: Point) -> bool:
    return math.dist(a, b) < UTILITY_RADIUS


HERE = Point(100.0, 200.0)


def test_peaks_take_the_busiest_cast_and_suppress_its_neighbours() -> None:
    row = [(0.0, 0.0), (300.0, 0.0), (600.0, 0.0), (5000.0, 0.0), (5000.0, 10.0), (5000.0, 20.0)]
    near = cl.neighbours([Point(*at) for at in row])
    assert cl.select_peaks(near, [1, 2, 3, 4, 5, 6], 3) == [1, 3]
    assert cl.select_peaks(near, [1, 1, 1, 4, 5, 6], 3) == [3]


def test_peaks_break_ties_by_the_first_cast() -> None:
    near = cl.neighbours([Point(x, 0.0) for x in (0.0, 100.0, 200.0)])
    assert cl.select_peaks(near, [1, 2, 3], 3) == [0]


def test_candidates_are_per_ability_and_order_free() -> None:
    found = [cast(n, n, "recon-bolt", HERE) for n in range(4)]
    found += [cast(n, n, "dark-cover", HERE, "omen") for n in range(3)]
    spots = cl.candidates(found)
    assert [(c.at.ability, c.agent) for c in spots] == [
        ("dark-cover", "omen"),
        ("recon-bolt", "sova"),
    ]
    assert cl.candidates(found[::-1]) == spots
    assert cl.candidates(found[:2]) == []


def test_shares_count_hits_inside_the_rounds_of_the_agent_only() -> None:
    base = [Base("sova", 1, n, "A", "attacker") for n in range(1, 5)]
    base += [Base("omen", 1, n, "A", "attacker") for n in range(1, 3)]
    hits = {0: {(1, 1, "A"), (1, 2, "A"), (9, 1, "A")}, 1: {(1, 1, "A")}}
    sova, omen, viper = shares(["sova", "omen", "viper"], hits, base)
    assert sova == Shares(Share(count=2, total=4), Share(count=1, total=1))
    assert omen.rounds == Share(count=1, total=2)
    assert viper.rounds == Share(count=0, total=0)


def test_grid_neighbours_equal_all_pairs() -> None:
    rng = random.Random(7)  # noqa: S311
    xy = [Point(rng.uniform(-900, 900), rng.uniform(-900, 900)) for _ in range(300)]
    xy += xy[:20] + [Point(350.0 * k, 350.0 * k) for k in range(-2, 3)]
    every = [[j for j, at in enumerate(xy) if close(at, here)] for here in xy]
    assert cl.neighbours(xy) == every


def random_casts(rng: random.Random, n: int) -> list[Cast]:
    def one() -> Cast:
        at = Point(rng.uniform(-1200, 1200), rng.uniform(-1200, 1200))
        found = cast(rng.randint(1, 6), rng.randint(1, 24), rng.choice(["smoke", "dart"]), at)
        return found._replace(team=rng.choice("AB"), side=rng.choice(["attacker", "defender"]))

    found = [one() for _ in range(n)]
    return found + [c._replace(x=math.nan) for c in found[:5]]


def test_hits_from_the_index_equal_all_pairs() -> None:
    rng = random.Random(11)  # noqa: S311
    found = random_casts(rng, 400)
    spots = [AbilityPoint(c.ability, c.x, c.y) for c in found[:5]]
    spots += [AbilityPoint(c.ability, c.x, c.y) for c in random_casts(rng, 30)[:30]]

    def every(side: str | None, but: str | None) -> cl.Hits:
        return {
            i: {
                (c.game, c.round, c.team)
                for c in found
                if c.ability == ability
                and side in (None, c.side)
                and c.team != but
                and close(Point(c.x, c.y), Point(x, y))
            }
            for i, (ability, x, y) in enumerate(spots)
        }

    assert cl.spot_hits(found, spots) == every(None, None)
    index = cl.side_index(found, "attacker")
    assert cl.league_hits_by_spot(index, "A", spots) == every("attacker", "A")


def test_rounds_of_a_team_and_of_the_league_equal_filtering_the_base() -> None:
    rng = random.Random(5)  # noqa: S311
    base = [
        Base(rng.choice(["sova", "omen"]), rng.randint(1, 6), rng.randint(1, 9), team, side)
        for team in "ABC"
        for side in ("attacker", "defender")
        for _ in range(60)
    ]
    agents = ["sova", "omen", "jett"]
    hits: cl.Hits = {
        i: {(rng.randint(1, 6), rng.randint(1, 9), rng.choice("ABC")) for _ in range(90)}
        for i in range(3)
    }
    index = played_index(base, "attacker")
    attack = [b for b in base if b.side == "attacker"]
    for team in "ABC":
        own = [index.get(a, NONE).of_team(team, range(1, 7)) for a in agents]
        assert shares_of(hits, own) == shares(agents, hits, [b for b in attack if b.team == team])
    league = [index.get(a, NONE).league({1, 2}, {2, 3, 4}) for a in agents]
    within = [b for b in attack if b.game in {3, 4}]
    assert shares_of(hits, league) == shares(agents, hits, within)
