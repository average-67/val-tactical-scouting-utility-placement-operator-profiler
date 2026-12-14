from typing import TYPE_CHECKING

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.evidence import Rate
from val_scout.core.rules import ECO_LOADOUT, HALF_LOADOUT
from val_scout.schemas.enums import BuyKind, Unit
from val_scout.services import overview

G = {"g1", "g2"}  # series s1: one series of two maps

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection


def test_overview_counts_the_kept_maps(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    assert (out.maps_played, out.rounds) == (3, 12)  # the Ascent map is left out
    (lotus,) = out.maps
    assert (lotus.map, lotus.maps.x, lotus.maps.n, lotus.rounds.x, lotus.rounds.n) == (
        "lotus",
        2,
        3,
        6,
        12,
    )
    assert out.record is not None
    assert (out.record.x, out.record.n) == (2, 2)
    other = overview.build(league, OSCAR, "2025")
    assert other is not None
    assert other.record is not None
    assert (other.record.x, other.maps[0].maps.x) == (0, 1)


def test_a_series_record_of_one_series_is_hidden(tmp_path: Path) -> None:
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
    # 1 series: a share over it is that series
    assert out.record == Rate(x=0, n=0, unit=Unit.series, hidden=True)
    assert (out.maps_played, out.maps[0].maps.n) == (2, 2)  # the maps are still served


def test_economy_is_the_round_win_rate_per_buy_with_its_rule(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    # three kept maps: a won pistol, a won half buy and two lost full buys each
    assert [(e.buy, e.won.x, e.won.n, e.won.unit) for e in out.economy] == [
        (BuyKind.pistol, 3, 3, Unit.rounds),
        (BuyKind.eco, 0, 0, Unit.rounds),
        (BuyKind.half, 3, 3, Unit.rounds),
        (BuyKind.full, 0, 6, Unit.rounds),
    ]
    assert sum(e.won.n for e in out.economy) == out.rounds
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
    assert [(s.side, s.rounds.x, s.rounds.n, s.rounds.unit) for s in out.sides] == [
        ("attacker", 3, 6, Unit.rounds),
        ("defender", 3, 6, Unit.rounds),
    ]
    assert sum(s.rounds.n for s in out.sides) == out.rounds
