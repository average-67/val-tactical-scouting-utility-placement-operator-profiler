from typing import TYPE_CHECKING

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.rules import ECO_LOADOUT, HALF_LOADOUT
from val_scout.schemas.enums import BuyKind
from val_scout.services import overview

G = {"g1", "g2"}  # series s1: one series of two maps

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection


def test_overview_counts_every_map(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    assert (out.maps_played, out.rounds) == (4, 16)
    lotus, ascent = out.maps
    assert (
        lotus.map,
        lotus.maps.count,
        lotus.maps.total,
        lotus.rounds.count,
        lotus.rounds.total,
    ) == (
        "lotus",
        2,
        3,
        6,
        12,
    )
    assert (ascent.map, ascent.maps.count, ascent.maps.total) == ("ascent", 1, 1)
    assert out.record is not None
    assert (out.record.count, out.record.total) == (3, 3)
    other = overview.build(league, OSCAR, "2025")
    assert other is not None
    assert other.record is not None
    assert (other.record.count, other.maps[0].maps.count) == (0, 1)


def test_a_series_record_of_one_series_is_served(tmp_path: Path) -> None:
    one = {
        name: [r for r in found if r.get("series_id", "s1") == "s1" and r.get("game_id", "g1") in G]
        for name, found in build_db.tables().items()
    }
    engine = build_db.write(tmp_path / "one.duckdb", one)
    with engine.connect() as conn:
        out = overview.build(conn, TANGO, "all")
        assert overview.build(conn, TANGO, "nope") is None
    engine.dispose()
    assert out is not None
    assert out.record is not None
    assert out.record.total == 1
    assert (out.maps_played, out.maps[0].maps.total) == (2, 2)  # the maps are still served


def test_economy_is_the_round_win_rate_per_buy_with_its_rule(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    # four maps: a won pistol, a won half buy and two lost full buys each
    assert [(e.buy, e.won.count, e.won.total) for e in out.economy] == [
        (BuyKind.pistol, 4, 4),
        (BuyKind.eco, 0, 0),
        (BuyKind.half, 4, 4),
        (BuyKind.full, 0, 8),
    ]
    assert sum(e.won.total for e in out.economy) == out.rounds
    bounds = {e.buy: (e.loadout_from, e.loadout_below) for e in out.economy}
    assert bounds == {
        BuyKind.pistol: (None, None),
        BuyKind.eco: (0, ECO_LOADOUT),
        BuyKind.half: (ECO_LOADOUT, HALF_LOADOUT),
        BuyKind.full: (HALF_LOADOUT, None),
    }


def test_sides_split_the_rounds_of_the_window(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    # three kept maps: rounds 1-2 on attack (a won pistol, a lost full buy), 3-4 on defense
    assert [(s.side, s.rounds.count, s.rounds.total) for s in out.sides] == [
        ("attacker", 4, 8),
        ("defender", 4, 8),
    ]
    assert sum(s.rounds.total for s in out.sides) == out.rounds


def test_buys_split_the_rounds_by_both_buys_and_follow_the_pistol(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    team = {(m.buy, m.versus): (m.won.count, m.won.total) for m in out.buys.team.matchups}
    opp = {(m.buy, m.versus): (m.won.count, m.won.total) for m in out.buys.opponents.matchups}
    assert team[BuyKind.full, BuyKind.full] == (0, 8)
    assert team[BuyKind.half, BuyKind.half] == (4, 4)
    assert opp[BuyKind.full, BuyKind.full] == (8, 8)
    assert opp[BuyKind.half, BuyKind.half] == (0, 4)
    chain = out.buys.team.chain
    assert [(r.count, r.total) for r in (chain.pistol, chain.conversion, chain.bonus)] == [
        (4, 4),
        (0, 4),
        (0, 0),
    ]
    theirs = out.buys.opponents.chain
    assert [(r.count, r.total) for r in (theirs.pistol, theirs.conversion, theirs.bonus)] == [
        (0, 4),
        (0, 0),
        (0, 0),
    ]
