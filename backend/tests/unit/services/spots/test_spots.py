import random

import pytest

from val_scout.core.points import Point
from val_scout.core.rules import habit
from val_scout.schemas.enums import Side
from val_scout.services.spots import build as sp
from val_scout.services.spots import cluster as cl
from val_scout.services.spots import shares as sh
from val_scout.services.spots.build import Place
from val_scout.services.spots.cluster import AbilityPoint, Base, Cast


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
    xy = [
        Point(*p)
        for p in [
            (0.0, 0.0),
            (300.0, 0.0),
            (600.0, 0.0),
            (5000.0, 0.0),
            (5000.0, 10.0),
            (5000.0, 20.0),
        ]
    ]
    # the middle cast reaches both ends
    assert cl.select_peaks(cl.neighbours(xy), [1, 2, 3, 4, 5, 6], 3) == [1, 3]
    assert cl.select_peaks(cl.neighbours(xy), [1, 1, 1, 4, 5, 6], 3) == [3]  # one round only near 0


def test_candidates_are_per_ability_and_order_free() -> None:
    rows = [(f"g{r}", r, 5.0, 100.0, 200.0, "p1", "one", "sova", "recon-bolt") for r in range(4)]
    rows += [(f"g{r}", r, 5.0, 100.0, 200.0, "p2", "two", "omen", "dark-cover") for r in range(3)]
    found = cl.candidates(casts(rows))
    assert [(c["ability"], c["agent"]) for c in found] == [
        ("dark-cover", "omen"),
        ("recon-bolt", "sova"),
    ]
    assert cl.candidates(casts(rows[::-1])) == found
    assert cl.candidates(casts(rows[:2])) == []  # under three rounds: no spot


def test_shares_count_hits_inside_the_agent_base_only() -> None:
    base = [Base("sova", "g1", r, "A", "attacker") for r in range(1, 5)]
    base += [Base("omen", "g1", r, "A", "attacker") for r in range(1, 3)]
    hits = {(0, "g1", 1, "A"), (0, "g1", 2, "A"), (0, "g9", 1, "A"), (1, "g1", 1, "A")}
    sova, omen, none = sh.shares(["sova", "omen", "viper"], hits, base)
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

    cls = dict.fromkeys([*single_game, qualifying], "placeable")
    found = sp.side_spots(place, "T", Side.defender, "bind", sp.Own(casts_found, cls))

    assert [spot.ability for spot, _ in found] == [qualifying]


def test_describe_reads_casts_within_the_radius() -> None:
    rows = [
        ("g1", r, t, 100.0, 200.0, "p1", "one", "sova", "recon-bolt")
        for r, t in ((1, -5.0), (2, 10.0), (3, 30.0))
    ]
    rows.append(("g1", 4, 1.0, 900.0, 200.0, "p1", "one", "sova", "recon-bolt"))  # 8 m away
    sides = ["defender", "attacker", "defender", "attacker"]  # the far cast does not count
    (d,) = sp.describe(casts(rows, sides), [AbilityPoint("recon-bolt", 100.0, 200.0)])
    assert d["side"] == "defender"  # both sides' casts: the side most casts here came from
    assert (d["uses"], d["buy_phase"], d["timed"], d["median_t"]) == (3, 1, 2, 20.0)
    assert d["early"] == {"x": 2, "n": 3, "unit": "casts"}
    assert d["players"] == [("one", 3)]


def test_peaks_break_ties_by_the_first_cast() -> None:
    assert cl.select_peaks(
        cl.neighbours([Point(0.0, 0.0), Point(100.0, 0.0), Point(200.0, 0.0)]), [1, 2, 3], 3
    ) == [0]


def test_grid_neighbours_equal_all_pairs() -> None:
    rng = random.Random(7)  # noqa: S311
    xy = [Point(rng.uniform(-900, 900), rng.uniform(-900, 900)) for _ in range(300)]
    xy += xy[:20]  # exact repeats and points on a square edge
    xy += [Point(350.0 * k, 350.0 * k) for k in range(-2, 3)]
    every = [[j for j, at in enumerate(xy) if cl.close(at, here, cl.UTILITY_RADIUS)] for here in xy]
    assert cl.neighbours(xy) == every


def _random_casts(rng: random.Random, n: int) -> list[Cast]:
    out = []
    for _ in range(n):
        x, y = rng.uniform(-1200, 1200), rng.uniform(-1200, 1200)
        out.append(
            Cast(
                rng.choice("AB"),
                f"g{rng.randint(1, 6)}",
                rng.randint(1, 24),
                None,
                None,
                None,
                rng.choice(["smoke", "dart", None]),
                x,
                y,
                "sova",
                None,
                "basic",
            )
        )
    out += [c._replace(x=None) for c in out[:5]]
    return out


# the plain all-pairs rule the grid search must match
def test_spot_hits_equal_all_pairs() -> None:
    rng = random.Random(11)  # noqa: S311
    found = _random_casts(rng, 400)
    spots = [
        AbilityPoint(
            rng.choice(["smoke", "dart"]), rng.uniform(-1200, 1200), rng.uniform(-1200, 1200)
        )
        for _ in range(30)
    ]
    spots += [  # on a cast
        AbilityPoint("smoke", c.x, c.y)
        for c in found[:5]
        if c.ability == "smoke" and c.x is not None and c.y is not None
    ]
    every = {
        (i, c.game_id, c.round, c.team_id)
        for i, (ability, x, y) in enumerate(spots)
        for c in found
        if c.ability == ability and cl.is_near(c.x, c.y, Point(x, y), cl.UTILITY_RADIUS)
    }
    assert cl.spot_hits(found, spots, cl.UTILITY_RADIUS) == every


def test_shares_equal_the_plain_count() -> None:
    rng = random.Random(13)  # noqa: S311
    base = list(
        {
            Base(
                rng.choice(["sova", "omen"]),
                f"g{rng.randint(1, 6)}",
                rng.randint(1, 24),
                rng.choice("AB"),
                "attacker",
            )
            for _ in range(300)
        }
    )
    hits = {
        (rng.randint(0, 3), f"g{rng.randint(1, 6)}", rng.randint(1, 24), rng.choice("AB"))
        for _ in range(200)
    }
    agents = ["sova", "omen", "sova", "viper"]

    def plain(idx: int, agent: str) -> dict:
        played = [(b.game_id, b.round, b.team_id) for b in base if b.agent == agent]
        hit = [r for r in played if (idx, *r) in hits]
        return {
            "rounds": {"x": len(hit), "n": len(played), "unit": "rounds"},
            "games": {
                "x": len({(g, t) for g, _, t in hit}),
                "n": len({(g, t) for g, _, t in played}),
                "unit": "maps",
            },
            "evidence": sorted((g, r) for g, r, _ in hit)[: sh.EVIDENCE],
        }

    assert sh.shares(agents, hits, base) == [plain(i, a) for i, a in enumerate(agents)]


# the league side of a spot: every other team's casts on that side, by the plain all-pairs rule
def test_league_hits_from_the_side_index_equal_all_pairs() -> None:
    rng = random.Random(12)  # noqa: S311
    found = [
        c._replace(side=rng.choice([Side.attacker, Side.defender, None]))
        for c in _random_casts(rng, 400)
    ]
    spots = [
        AbilityPoint(
            rng.choice(["smoke", "dart"]), rng.uniform(-1200, 1200), rng.uniform(-1200, 1200)
        )
        for _ in range(30)
    ]
    index = cl.side_index(found, Side.attacker)
    for team in {c.team_id for c in found}:
        every = {
            (i, c.game_id, c.round, c.team_id)
            for i, (ability, x, y) in enumerate(spots)
            for c in found
            if c.side == Side.attacker
            and c.team_id != team
            and c.ability == ability
            and cl.is_near(c.x, c.y, Point(x, y), cl.UTILITY_RADIUS)
        }
        assert cl.league_hits(index, team, spots, cl.UTILITY_RADIUS) == every


def test_side_index_is_built_once_per_casts_and_side() -> None:
    found = _random_casts(random.Random(13), 50)  # noqa: S311
    assert cl.side_index(found, Side.attacker) is cl.side_index(found, Side.attacker)
    assert cl.side_index(found, Side.attacker) is not cl.side_index(found, Side.defender)


# a team's rounds, and every other team's, read from the side's index equal filtering the base
def test_team_rounds_from_the_played_index_equal_filtering_the_base() -> None:
    rng = random.Random(5)  # noqa: S311 - a seeded test sequence
    base = [
        Base(
            rng.choice(["sova", "omen", "viper"]),
            f"g{rng.randint(1, 6)}",
            rng.randint(1, 9),
            rng.choice("ABC"),
            rng.choice(["attacker", "defender"]),
        )
        for _ in range(400)
    ]
    agents = ["sova", "omen", "viper", "jett"]
    hits = {
        (rng.randint(0, 3), f"g{rng.randint(1, 6)}", rng.randint(1, 9), rng.choice("ABC"))
        for _ in range(300)
    }
    played = sh.played_index(base, "attacker")
    for team in "ABC":
        for own in (True, False):
            rounds = [sh.TeamRounds(played.get(a, sh.AgentRounds()), team, own=own) for a in agents]
            wanted = [b for b in base if b.side == "attacker" and (b.team_id == team) == own]
            mine = {h for h in hits if (h[3] == team) == own}
            # every hit, the other side's too: a team's rounds read only the team's own, or the rest
            assert sh.shares_of(agents, sh.by_spot(hits), rounds) == sh.shares(agents, mine, wanted)
