from typing import Any

import pytest

from val_scout.core.evidence import Rate
from val_scout.export.check import Kept, window_remainders
from val_scout.export.remainder import (
    across_maps,
    inside,
    no_single_games,
    one_game_left,
    published,
    published_habits,
)
from val_scout.schemas.enums import HabitKey, Side, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.overview import MapRecord, OverviewOut
from val_scout.schemas.veto import VetoOut


def rate(n: int, *, x: int = 0, unit: str = "maps") -> dict[str, Any]:
    return {"x": x, "n": n, "unit": unit, "hidden": False}


def overview(total: int, *parts: int) -> dict[str, Any]:
    return {
        "maps_played": total,
        "rounds": 0,
        "maps": [{"map": f"m{i}", "maps": rate(n), "rounds": rate(0)} for i, n in enumerate(parts)],
    }


@pytest.mark.parametrize(("left", "flagged"), [(0, False), (1, True), (2, False)])
def test_an_overview_against_its_map_records(left: int, *, flagged: bool) -> None:
    found = inside("overview", overview(5 + left, 3, 2))
    assert any(one_game_left(r) for r in found) is flagged


def test_an_operator_answer_against_its_buys() -> None:
    side = {"attacker": rate(10, unit="rounds"), "defender": rate(10, unit="rounds")}
    body = {
        "hold": side,
        "by_buy": {"full": rate(8), "half": rate(11)},
        "by_map": [{"hold": rate(20)}],
        "won_with": rate(12),
        "won_without": rate(8),
    }
    assert [(r.name, one_game_left(r)) for r in inside("operator", body)] == [
        ("by_buy", True),
        ("by_map", False),
        ("won", False),
    ]


def test_a_season_against_its_events_and_all_against_its_seasons() -> None:
    def games(**by_window: int) -> list[Any]:
        return [{"team": "t", "window": w, "games": g} for w, g in by_window.items()]

    def remainders(found: list[Any]) -> list[Any]:
        kept = Kept(
            set(),
            {},
            {},
            window_kinds={
                ("t", "2024"): "season",
                ("t", "2025"): "season",
                ("t", "a-2025"): "event",
                ("t", "b-2025"): "event",
            },
            season_events={("t", "2025"): {"a-2025", "b-2025"}},
        )
        return list(window_remainders(found, kept))

    ok = games(all=5, **{"2025": 5, "a-2025": 3, "b-2025": 2})
    assert remainders(ok) == []
    short = games(all=5, **{"2025": 5, "a-2025": 3, "b-2025": 1})
    assert [f.rule for f in remainders(short)] == ["one_game_remainder"]
    assert [f.rule for f in remainders(games(all=5, **{"2024": 2, "2025": 2}))] == [
        "one_game_remainder"
    ]


def habits(seen: int) -> HabitsOut:
    rate_ = Rate(x=1, n=seen, unit=Unit.maps)
    habit = Habit(
        key=HabitKey.pace,
        side=Side.attacker,
        rate=rate_,
        league=rate_,
        seen=rate_,
        repeats=True,
        comp=None,
    )
    return HabitsOut(habits=[habit])


def test_a_hidden_one_map_part_leaves_one_map_by_subtraction_so_the_writer_hides_another() -> None:
    found = published_habits({"": habits(4), "a": habits(3), "b": habits(1)})
    seen = {m: b["habits"][0]["seen"] for m, b in found.items()}
    assert seen["b"]["hidden"]
    assert seen["a"]["hidden"]  # the smallest part still shown goes too
    assert seen[""]["n"] == 4
    assert [one_game_left(r) for r in across_maps(found[""], [found["a"], found["b"]])] == [
        False,
        False,
        False,
    ]


def test_a_rounds_rate_hidden_by_the_remainder_rule_keeps_its_unit() -> None:
    model = OverviewOut(
        record=None,
        maps=[
            MapRecord(
                map="m1",
                maps=Rate(x=1, n=2, unit=Unit.maps),
                rounds=Rate(x=2, n=4, unit=Unit.rounds),
            )
        ],
        rounds=5,
        maps_played=2,
    )
    result = published(model)
    assert isinstance(result, dict)
    assert result["maps"][0]["rounds"] == {
        "x": 0,
        "n": 0,
        "unit": "rounds",
        "hidden": True,
        "low": None,
        "high": None,
        "thin": True,
    }


def test_every_rate_over_one_is_hidden_whatever_its_unit() -> None:
    out = no_single_games({"a": [rate(1, unit="casts")], "b": rate(2)})
    assert isinstance(out, dict)
    assert out["a"][0]["hidden"]
    assert (out["a"][0]["x"], out["a"][0]["n"], out["a"][0]["unit"]) == (0, 0, "casts")
    assert out["b"] == rate(2)


def vmap(name: str, *, first: int, decider: int, n: int = 5) -> dict[str, Any]:
    def rs(x: int) -> dict[str, Any]:
        return rate(n, x=x, unit="series")

    return {
        "map": name,
        "bans": rs(0),
        "picks": rs(0),
        "first_bans": rs(first),
        "decider": rs(decider),
    }


def veto_body(*maps: dict[str, Any]) -> dict[str, Any]:
    return {"maps": list(maps), "after": [], "usual": [], "thin": True}


def test_veto_deciders_leave_no_one_series_by_subtraction() -> None:
    # 5 series, deciders 2 + 2: the fifth is left alone, so a published part must go
    body = veto_body(vmap("a", first=3, decider=2), vmap("b", first=2, decider=2))
    assert {r.name: one_game_left(r) for r in inside("veto", body)} == {
        "first_bans": False,
        "picks": False,
        "decider": True,
    }
    done = _settle_veto_body(body)
    assert all(not one_game_left(r) for r in inside("veto", done))
    assert sum(m["decider"]["hidden"] for m in done["maps"]) == 1
    assert [m["decider"]["x"] for m in done["maps"]] == [0, 2] or [
        m["decider"]["x"] for m in done["maps"]
    ] == [2, 0]


def test_veto_picks_leave_no_one_series_by_subtraction() -> None:
    # 5 series, picks 2 + 2 (one series ended with no recorded pick)
    maps = [vmap("a", first=0, decider=0), vmap("b", first=0, decider=0)]
    for m in maps:
        m["picks"] = rate(5, x=2, unit="series")
    body = veto_body(*maps)
    assert {r.name: one_game_left(r) for r in inside("veto", body)}["picks"]
    done = _settle_veto_body(body)
    assert sum(m["picks"]["hidden"] for m in done["maps"]) == 1


def test_veto_with_no_remainder_is_left_alone() -> None:
    body = veto_body(vmap("a", first=3, decider=3), vmap("b", first=2, decider=2))
    assert not any(
        m[f]["hidden"] for m in _settle_veto_body(body)["maps"] for f in ("first_bans", "decider")
    )


def _settle_veto_body(body: dict[str, Any]) -> dict[str, Any]:
    out = VetoOut.model_validate(body)
    published_body = published(out)
    assert isinstance(published_body, dict)
    return published_body
