from typing import TYPE_CHECKING

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Unit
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
