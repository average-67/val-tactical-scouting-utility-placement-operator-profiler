# Patch ranges of one team from plain rows: blocks, the served set, and the one-map rule.

from collections import Counter
from itertools import combinations

from val_scout.core.ranges import RangeGame, patch_blocks, plan
from val_scout.core.windows import patch_version


def game(
    n: int,
    patch: str,
    event: str = "cup",
    season: str = "2025",
    players: tuple[str, ...] = ("p",),
) -> RangeGame:
    return RangeGame(f"g{n}", patch, ("lotus", event, season), frozenset(players), season, event)


def league(spec: list[tuple[str, int]], *, season: str = "2025") -> list[RangeGame]:
    out: list[RangeGame] = []
    for patch, n in spec:
        out += [game(len(out) + i, patch, season=season) for i in range(n)]
    return out


def test_a_patch_with_one_map_of_a_unit_joins_its_neighbour() -> None:
    assert patch_blocks(league([("1.0", 1), ("1.1", 1), ("1.2", 2)])) == [["1.0", "1.1"], ["1.2"]]


def test_a_rest_with_one_map_joins_the_blocks_before_it() -> None:
    found = league([("1.0", 2), ("1.1", 2), ("1.2", 1)])
    assert patch_blocks(found) == [["1.0"], ["1.1", "1.2"]]


def test_units_of_one_map_never_force_a_block() -> None:
    found = [game(1, "1.0", event="a"), game(2, "1.1", event="b"), game(3, "1.2", event="c")]
    assert patch_blocks(found) == [["1.0"], ["1.1"], ["1.2"]]


def test_a_player_with_one_map_on_a_patch_joins_the_patches_around_it() -> None:
    found = [
        game(i, p, players=("p", "s") if i in (0, 3) else ("p",))
        for i, p in enumerate(["1.0", "1.0", "1.1", "1.1", "1.2", "1.2"])
    ]
    assert patch_blocks(found) == [["1.0", "1.1"], ["1.2"]]


def test_only_ranges_between_blocks_are_served_and_the_rest_listed_with_maps() -> None:
    found = league([("1.0", 1), ("1.1", 1), ("1.2", 2), ("1.3", 2)])
    got = plan(found, [frozenset(g.game for g in found)])
    assert sorted(got.served) == [
        "patches-1.0-1.1",
        "patches-1.0-1.2",
        "patches-1.0-1.3",
        "patches-1.2-1.2",
        "patches-1.2-1.3",
        "patches-1.3-1.3",
    ]
    assert got.served["patches-1.0-1.3"].kind == "meta"  # the latest blocks until 5 maps
    # 1.1 alone ends no block: those ranges are listed with their maps, not served
    assert got.unavailable == {"patches-1.1-1.2": ("range", 3), "patches-1.1-1.3": ("range", 5)}


def test_a_range_equal_to_all_is_not_a_second_window() -> None:
    found = league([("1.0", 2), ("1.1", 2)])
    got = plan(found, [frozenset(g.game for g in found)])
    assert sorted(got.served) == ["patches-1.0-1.0", "patches-1.1-1.1"]


# the rule itself: for every pair of served windows of one team where one holds the other, every
# unit and every player in a unit differs by 0 or 2+ maps
def test_no_two_served_ranges_differ_by_one_map_in_any_unit() -> None:
    spec = [("1.0", 3), ("1.1", 2), ("1.2", 5), ("1.3", 1), ("1.4", 4), ("1.5", 2)]
    found = []
    for patch, n in spec:
        for _ in range(n):
            found.append(
                game(
                    len(found),
                    patch,
                    event="a" if len(found) % 3 else "b",
                    players=("p", "q") if len(found) % 4 == 0 else ("p",),
                )
            )
    got = plan(found, [frozenset(g.game for g in found)])
    by = {g.game: g for g in found}

    def counts(games: frozenset[str]) -> Counter:
        out: Counter = Counter()
        for gid in games:
            g = by[gid]
            out[g.unit] += 1
            out.update((g.unit, p) for p in g.players)
        return out

    windows = [s.games for s in got.served.values()] + [frozenset(by)]
    assert len(windows) > 3
    for inner, outer in combinations(sorted(windows, key=len), 2):
        if inner < outer:
            diff = counts(outer) - counts(inner)
            assert 1 not in diff.values()


def test_a_season_and_a_range_make_a_combined_window() -> None:
    found = league([("1.0", 2), ("1.1", 2)], season="2024") + [
        game(10 + i, p, season="2025", event="b")
        for i, p in enumerate(["1.1", "1.1", "1.2", "1.2"])
    ]
    got = plan(found, [frozenset(g.game for g in found)])
    assert got.served["2025~patches-1.1-1.2"].kind == "season_range"
    assert sorted(got.patches, key=patch_version) == got.patches


def test_a_range_with_the_maps_of_another_window_is_its_alias() -> None:
    found = league([("1.0", 2), ("1.1", 2)])
    everything = frozenset(g.game for g in found)
    out = plan(found, {everything}, {everything: "all"})
    assert set(out.served) == {"patches-1.0-1.0", "patches-1.1-1.1"}
    # the whole stretch is the window "all", whatever its base
    assert {k: v for k, v in out.aliases.items() if k.endswith("1.0-1.1")} == {
        "patches-1.0-1.1": "all",
        "2025~patches-1.0-1.1": "all",
        "cup~patches-1.0-1.1": "all",
    }


def test_a_range_equal_to_an_earlier_served_range_is_its_alias() -> None:
    # the second season is the whole of patch 1.1: its range is the bare range of that patch
    found = league([("1.0", 2)]) + league([("1.1", 2)], season="2026")
    found = [g._replace(game=f"x{i}") for i, g in enumerate(found)]
    everything = frozenset(g.game for g in found)
    out = plan(found, {everything}, {everything: "all"})
    assert out.aliases.get("2026~patches-1.1-1.1") == "patches-1.1-1.1"
    assert "patches-1.1-1.1" in out.served
