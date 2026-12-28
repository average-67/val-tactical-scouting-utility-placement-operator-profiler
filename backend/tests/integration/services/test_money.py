from datetime import UTC, datetime
from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import OSCAR, OTHER, TANGO
from val_scout.dao.build_schema import metadata
from val_scout.schemas.enums import Side
from val_scout.services import habits, money

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator
    from pathlib import Path
    from typing import Any

    from sqlalchemy import Connection

    from val_scout.schemas.money import Money

    type Gear = Callable[[int], int]
    type Tables = dict[str, list[dict[str, Any]]]

MIKE, NOVEMBER = "300", "400"
CUP, FINAL = "Cup - Stage 1 2025", "Masters - Final 2025"
DAY = datetime(2025, 1, 1, tzinfo=UTC)


def _rising(number: int) -> int:
    return 1_000 * number


def _play(
    out: Tables,
    name: str,
    gear: dict[str, Gear],
    rounds: int = 24,
    at: tuple[str, str] = (CUP, "lotus"),
) -> None:
    event, m = at
    game = {"game_id": name, "series_id": name, "map": m, "started_at": DAY, "event": event}
    out["games"].append(game)
    for team, opponent, first in zip(gear, [*gear][::-1], OTHER, strict=True):
        out["game_team"].append(
            game | {"team_id": team, "opp_id": opponent, "team_name": team, "won": True}
        )
        for number in range(1, rounds + 1):
            side = OTHER[first] if 12 < number <= 24 else first
            row = {"game_id": name, "round": number, "team_id": team, "side": side}
            out["team_round"].append(row | {"map": m, "won": True, "buy": "full"})
            out["loadouts"] += [
                row
                | {"player_id": f"{team}-{i}", "agent": "jett", "money": 100 * number}
                | {"loadout": gear[team](number) // 5}
                for i in range(5)
            ]


@pytest.fixture
def played(tmp_path: Path) -> Iterator[Callable[[Tables], Connection]]:
    opened = []

    def connect(found: Tables) -> Connection:
        engine = build_db.write(tmp_path / f"{len(opened)}.duckdb", found)
        opened.append((engine, engine.connect()))
        return opened[-1][1]

    yield connect
    for engine, conn in opened:
        conn.close()
        engine.dispose()


def _tables() -> Tables:
    return {name: [] for name in metadata.tables}


def _by_side(conn: Connection, window: str = "all", m: str | None = None) -> dict[Any, Money]:
    return {found.side: found for found in money.build(conn, TANGO, window, m)}


def test_both_halves_share_a_round_and_overtime_is_left_out(played: Callable) -> None:
    found = _tables()
    _play(found, "g", {TANGO: _rising, OSCAR: _rising}, rounds=26)
    got = _by_side(played(found))
    assert list(got) == [None, Side.attacker, Side.defender]
    both, attack, defence = got.values()
    assert both.gear.by_round == [1_000 * r for r in range(7, 19)]
    assert attack.gear.by_round == [1_000 * r for r in range(1, 13)]
    assert defence.gear.by_round == [1_000 * r for r in range(13, 25)]
    assert [m.gear.middle for m in got.values()] == [13_500, 7_500, 19_500]
    assert [m.left.middle for m in got.values()] == [6_750, 3_750, 9_750]
    assert [(m.maps, m.rounds) for m in got.values()] == [(1, 16), (1, 8), (1, 8)]
    assert both.maps_by_round == [1] * 12
    assert (both.leagues[0].maps, both.leagues[0].gear.middle) == (0, None)


def test_the_league_is_both_teams_of_the_games_the_team_did_not_play(played: Callable) -> None:
    found = _tables()
    _play(found, "g", {TANGO: lambda _: 5_000, OSCAR: lambda _: 90_000})
    _play(found, "h", {MIKE: lambda _: 10_000, NOVEMBER: lambda _: 20_000})
    (league,) = _by_side(played(found))[None].leagues
    assert (league.name, league.maps) == (None, 1)
    assert league.gear.by_round == [15_000] * 12
    assert league.gear.middle == 15_000
    assert league.left.by_round == [500 * r for r in range(7, 19)]
    assert league.left.middle == 6_750


def test_a_replayed_round_moves_no_later_one(played: Callable) -> None:
    found = _tables()
    _play(found, "g", {TANGO: _rising, OSCAR: _rising})
    for row in [*found["team_round"], *found["loadouts"]]:
        row["round"] += row["round"] >= 5
    both, attack, defence = _by_side(played(found)).values()
    assert both.gear.by_round == [1_000 * r for r in range(7, 19)]
    assert attack.gear.by_round == [1_000 * r for r in range(1, 13)]
    assert defence.gear.by_round == [1_000 * r for r in range(13, 25)]


def test_a_map_with_both_sides_in_one_half_is_left_out(played: Callable) -> None:
    found = _tables()
    for name in ("g", "h", "i"):
        _play(found, name, {TANGO: _rising, OSCAR: _rising})
    for row in found["team_round"]:
        if (row["game_id"], row["round"]) in {("g", 13), ("h", 12)}:
            row["side"] = OTHER[row["side"]]
    mine = _by_side(played(found))[None]
    assert (mine.maps, mine.maps_by_round) == (1, [1] * 12)


def test_a_team_that_wins_early_is_compared_over_the_rounds_it_played(played: Callable) -> None:
    found = _tables()
    _play(found, "g", {TANGO: _rising, OSCAR: _rising}, rounds=16)
    _play(found, "h", {MIKE: _rising, NOVEMBER: _rising})
    mine = _by_side(played(found))[None]
    assert mine.rounds == 9
    assert mine.gear.middle == mine.leagues[0].gear.middle
    assert mine.gear.by_round == mine.leagues[0].gear.by_round


def test_the_league_keeps_the_rounds_the_team_never_reached(played: Callable) -> None:
    found = _tables()
    _play(found, "g", {TANGO: _rising, OSCAR: _rising}, rounds=14)
    _play(found, "h", {MIKE: _rising, NOVEMBER: _rising})
    defence = _by_side(played(found))[Side.defender]
    assert defence.gear.by_round == [13_000, 14_000, *[None] * 10]
    assert defence.maps_by_round == [1, 1, *[0] * 10]
    assert (defence.gear.middle, defence.rounds) == (None, 0)
    assert defence.leagues[0].gear.by_round == [
        *[13_000, 14_000],
        *[1_000 * r for r in range(9, 19)],
    ]
    assert not defence.leagues[0].gear.clear


def test_the_own_competition_stands_beside_every_game(played: Callable) -> None:
    found = _tables()
    _play(found, "g", {TANGO: _rising, OSCAR: _rising})
    _play(found, "h", {MIKE: lambda _: 10_000, NOVEMBER: lambda _: 10_000})
    _play(found, "i", {MIKE: lambda _: 30_000, NOVEMBER: lambda _: 30_000}, at=(FINAL, "bind"))
    conn = played(found)
    leagues = _by_side(conn)[None].leagues
    assert [(x.name, x.maps, x.gear.middle) for x in leagues] == [
        (None, 2, 20_000),
        ("Cup", 1, 10_000),
    ]
    assert [x.name for x in _by_side(conn, "cup-stage-1-2025")[None].leagues] == [None]
    on_lotus = _by_side(conn, m="lotus")[None].leagues
    assert [(x.name, x.maps, x.gear.middle) for x in on_lotus] == [(None, 1, 10_000)]
    assert money.build(conn, TANGO, "all", "bind") == []


@pytest.mark.parametrize(
    ("maps", "others", "gap", "clear"),
    [
        (8, 8, 550, True),
        (8, 8, 520, False),
        (7, 8, 5_000, False),
        (8, 7, 5_000, False),
    ],
)
def test_a_gap_is_clear_with_eight_maps_and_twice_its_error_over_maps(
    played: Callable, maps: int, others: int, gap: int, *, clear: bool
) -> None:
    found = _tables()
    for i in range(maps):
        swing = 1_000 * (i % 2)
        _play(found, f"g{i}", {TANGO: lambda _, s=swing: 20_000 - gap + s, OSCAR: _rising})
    for i in range(others):
        swing = 1_000 * (i % 2)
        _play(found, f"h{i}", {t: lambda _, s=swing: 20_000 + s for t in (MIKE, NOVEMBER)})
    assert _by_side(played(found))[None].leagues[0].gear.clear is clear


def test_maps_that_end_before_the_middle_rounds_do_not_make_a_gap_clear(played: Callable) -> None:
    found = _tables()
    for i in range(8):
        rounds = 24 if i else 14
        _play(found, f"g{i}", {TANGO: lambda _: 5_000, OSCAR: _rising}, rounds=rounds)
        _play(found, f"h{i}", {MIKE: lambda _: 20_000, NOVEMBER: lambda _: 20_000})
    got = _by_side(played(found))
    assert got[None].leagues[0].gear.clear
    assert not got[Side.defender].leagues[0].gear.clear


def test_two_teams_that_differ_in_every_map_add_no_error(played: Callable) -> None:
    found = _tables()
    for i in range(8):
        swing = 1_000 * (i % 2)
        _play(found, f"g{i}", {TANGO: lambda _, s=swing: 18_000 + s, OSCAR: _rising})
        _play(found, f"h{i}", {MIKE: lambda _: 15_000, NOVEMBER: lambda _: 25_000})
    assert _by_side(played(found))[None].leagues[0].gear.clear


def test_the_habits_answer_carries_the_money(played: Callable) -> None:
    found = _tables()
    _play(found, "g", {TANGO: _rising, OSCAR: _rising})
    conn = played(found)
    assert habits.build(conn, TANGO, "all", "lotus").money == money.build(
        conn, TANGO, "all", "lotus"
    )
