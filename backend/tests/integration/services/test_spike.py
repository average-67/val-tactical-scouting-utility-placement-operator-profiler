from typing import TYPE_CHECKING

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.callouts import callouts
from val_scout.core.minimaps import MINIMAPS
from val_scout.schemas.enums import Side
from val_scout.services import spike

if TYPE_CHECKING:
    from pathlib import Path


# a position in centimetres on a named place of the map
def _on(map_name: str, place: str) -> dict[str, float]:
    m = MINIMAPS[map_name]
    u, v = next((u, v) for n, _, u, v in callouts(map_name) if n == place)
    return {"x": (v - m.y_add) / m.y_mult, "y": (u - m.x_add) / m.x_mult}


def test_a_plant_counts_for_both_teams_on_its_site(tmp_path: Path) -> None:
    tables = build_db.tables()
    maps = {g["game_id"]: g["map"] for g in tables["games"]}
    lotus = [p for p in tables["plants"] if maps[p["game_id"]] == "lotus"]
    for p in tables["plants"]:
        site = "C Site" if p is lotus[0] else "A Site"
        p.update(
            _on(maps[p["game_id"]], site) | {"team_id": TANGO, "t": 65.0 if p is lotus[0] else 20}
        )
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    with engine.connect() as conn:
        mine = spike.build(conn, TANGO, "all")
        theirs = spike.build(conn, OSCAR, "all")
        assert spike.build(conn, TANGO, "nope") is None
    engine.dispose()
    assert mine is not None
    assert theirs is not None
    attack = next(m for m in mine.maps if m.map == "lotus").sides[0]
    defence = next(m for m in theirs.maps if m.map == "lotus").sides[1]
    n = len(lotus)
    # round 2 of every map is TANGO's attack, lost
    assert (attack.side, defence.side) == (Side.attacker, Side.defender)
    assert (attack.planted.count, attack.planted.total) == (n, 2 * n)
    assert [(s.site, s.planted.count, s.planted.total) for s in attack.sites] == [
        ("A Site", n - 1, n),
        ("C Site", 1, n),
        ("B Site", 0, n),
    ]
    assert [t.planted.count for t in attack.times] == [n - 1, 0, 1]
    assert (attack.won.count, defence.won.count, defence.won.total) == (0, n, n)
    assert (defence.planted.count, defence.planters) == (n, [])


def test_a_plant_without_a_place_or_a_time_still_counts(tmp_path: Path) -> None:
    tables = build_db.tables()
    for p in tables["plants"]:
        p |= {"x": None, "y": None, "t": None, "team_id": TANGO}
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    with engine.connect() as conn:
        out = spike.build(conn, TANGO, "all")
    engine.dispose()
    assert out is not None
    attack = next(m for m in out.maps if m.map == "lotus").sides[0]
    assert (attack.planted.count, attack.won.total) == (attack.planted.total // 2,) * 2
    assert attack.planted.count > 0
    assert [t.planted.count for t in attack.times] == [0, 0, 0]
    assert [s.planted.total for s in attack.sites] == [0, 0, 0]
