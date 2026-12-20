# The export's counter wiring over the made-up spot league: Tango's nanoswarm and toxic screen
# spots (50 rounds) are among its counters; Oscar casts flash near them in 8 attack rounds (kept)
# and smoke in 3 (dropped).

from typing import TYPE_CHECKING

import pytest

from support import build_db, synthetic
from support.export_run import body_of
from val_scout.export import map_jobs
from val_scout.schemas.enums import Feature

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Connection


@pytest.fixture(scope="module")
def league(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = synthetic.tables()
    for r in rows["game_team"]:
        r |= {"map": synthetic.MAP, "event": "Cup 2025"}
    nano = next(c for c in rows["casts"] if c["team_id"] == "O1")
    attack = nano | {"side": "attacker", "x": 1200.0, "y": 1000.0}
    rows["casts"] += [
        attack | {"game_id": g, "round": r, "ability": "flash"}
        for g in ("og0", "og1")
        for r in (1, 2, 3, 4)
    ]
    rows["casts"] += [
        attack | {"game_id": "og0", "round": r, "ability": "smoke"} for r in (7, 8, 9)
    ]
    engine = build_db.write(tmp_path_factory.mktemp("counters") / "build.duckdb", rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def test_a_pair_stores_only_counters_with_8_casts_near(league: Connection) -> None:
    groups = {team: [("all", [synthetic.MAP])] for team in ("tango", "oscar", "omega")}
    found = {
        (r["feature"], r["team"], r.get("opponent")): body_of(r)
        for r in map_jobs.places(league, groups)
        if r["feature"] in {Feature.counters, Feature.matchup}
    }
    base = found[Feature.counters, "tango", None]["counters"]
    assert all(c["hit"]["total"] >= 8 and c["clear_with"] == [] for c in base)
    pair = found[Feature.matchup, "tango", "oscar"]["counters"]
    # the nanoswarm and toxic screen spots share the place; the turret is far off
    assert [
        (c["ability"], [(n["ability"], n["count"]["count"]) for n in c["clear_with"]]) for c in pair
    ] == [(a, [("flash", 8)]) for a in ("nanoswarm", "toxic-screen")]
    assert all(c | {"clear_with": []} in base for c in pair)
    assert (Feature.matchup, "tango", "omega") not in found  # nothing cast near: no row
