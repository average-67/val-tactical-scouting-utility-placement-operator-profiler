# The game refs on spot and ability rows: the maps behind a count, newest first, never IDs.

from typing import TYPE_CHECKING

import pytest

from support import build_db, synthetic
from val_scout.schemas.common import GameRef
from val_scout.services import game_refs
from val_scout.services.spots import build as spots

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


# the made-up spot league with Tango's games played against Oscar (it has none of its own)
@pytest.fixture(scope="module")
def met(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = synthetic.tables()
    for r in rows["game_team"]:
        r |= {"map": synthetic.MAP, "event": "Cup 2025", "opp_id": "O1", "game_number": 1}
    path: Path = tmp_path_factory.mktemp("spot-games") / "build.duckdb"
    engine = build_db.write(path, rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def test_a_spot_lists_the_maps_it_was_cast_on_newest_first(met: Connection) -> None:
    out = spots.build(met, "T", "all", synthetic.MAP)
    assert out is not None
    nano = next(s for s in out.spots if s.ability == "nanoswarm")
    assert len(nano.games) == nano.maps.count == 5
    assert [g.date for g in nano.games] == sorted((g.date for g in nano.games), reverse=True)
    assert {(g.opponent, g.map_no) for g in nano.games} == {("oscar", 1)}


def test_an_ability_row_lists_the_maps_of_its_rounds(met: Connection) -> None:
    out = spots.build(met, "T", "all", synthetic.MAP)
    assert out is not None
    turret = next(a for a in out.abilities if a.ability == "turret")
    assert [g.date for g in turret.games] == [
        "2025-05-01",
        "2025-04-01",
        "2025-03-01",
        "2025-02-01",
        "2025-01-01",
    ]


def test_the_refs_are_cut_at_twenty_and_a_ref_carries_no_id(met: Connection) -> None:
    found = {
        f"g{i}": GameRef(date=f"2025-01-{i:02d}", opponent="x", map_no=1) for i in range(1, 29)
    }
    newest = game_refs.newest(found, found)
    assert len(newest) == game_refs.SHOWN == 20
    assert newest[0].date == "2025-01-28"
    assert set(GameRef.model_fields) == {"date", "opponent", "map_no"}
    assert game_refs.refs(met)  # built from the kept maps with an opponent that has a slug
