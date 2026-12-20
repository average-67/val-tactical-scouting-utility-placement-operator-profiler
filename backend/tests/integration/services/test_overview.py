from typing import TYPE_CHECKING

from support import build_db
from support.build_db import OSCAR, TANGO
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


def test_economy_is_the_round_win_rate_per_buy(league: Connection) -> None:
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


def test_sides_split_the_rounds_of_the_window(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    # three kept maps: rounds 1-2 on attack (a won pistol, a lost full buy), 3-4 on defense
    assert [(s.side, s.rounds.count, s.rounds.total) for s in out.sides] == [
        ("attacker", 4, 8),
        ("defender", 4, 8),
    ]
    assert sum(s.rounds.total for s in out.sides) == out.rounds


def test_the_pistol_chain_follows_the_pistol_round(league: Connection) -> None:
    out = overview.build(league, TANGO, "all")
    assert out is not None
    chain = out.pistol
    assert [(r.count, r.total) for r in (chain.pistol, chain.conversion, chain.bonus)] == [
        (4, 4),
        (0, 4),
        (0, 0),
    ]


def test_between_maps_counts_the_next_map_after_a_lost_one_and_the_half_lead(
    tmp_path: Path,
) -> None:
    rows = build_db.tables()
    # s1: g1 lost (Tango), g2 next on lotus; g2 lost as the last map of the series: no next map
    for r in (r for r in rows["game_team"] if r["series_id"] == "s1"):
        r["game_number"] = int(r["game_id"][1:])
        if r["team_id"] == TANGO:
            r["won"] = False
    for r in rows["game_team"]:
        if r["game_id"] == "g2" and r["team_id"] == TANGO:
            r["map"] = "haven"
    for r in rows["game_team"]:
        if r["game_id"] == "g2" and r["team_id"] == OSCAR:
            r["map"] = "haven"
    # g3: Tango wins rounds 1-3 of the first half and so leads (it won the map)
    for r in rows["team_round"]:
        if r["game_id"] == "g3" and r["team_id"] == TANGO and r["round"] == 2:
            r["won"] = True
    engine = build_db.write(tmp_path / "between.duckdb", rows)
    with engine.connect() as conn:
        out = overview.build(conn, TANGO, "all")
    engine.dispose()
    assert out is not None
    after = [(n.map, n.count, n.total) for n in out.between_maps.after_lost_map]
    assert after == [("haven", 1, 1)]
    # g1 and g2 are 2 of 4 rounds won (no lead); g3 leads and was won; g4 is 2 of 4 too
    held = out.between_maps.half_lead_held
    assert (held.count, held.total) == (1, 1)
