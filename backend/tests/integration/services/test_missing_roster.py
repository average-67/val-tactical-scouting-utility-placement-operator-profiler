from typing import TYPE_CHECKING

import pytest

from support import build_db
from val_scout.services import players
from val_scout.services.operator import holds as operator

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


@pytest.fixture
def missing_roster(tmp_path: Path) -> Iterator[Connection]:
    data = build_db.tables()
    data["rosters"] = [r for r in data["rosters"] if r["player_id"] != build_db.BEE[0]]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            yield conn
    finally:
        engine.dispose()


def test_players_skip_a_loadout_player_without_a_roster_handle(missing_roster: Connection) -> None:
    out = players.build(missing_roster, build_db.TANGO, "all")
    assert out is not None
    assert [player.name for player in out.players] == ["Ace", "Cid"]


def test_operator_skips_a_holder_without_a_roster_handle(missing_roster: Connection) -> None:
    out = operator.build(missing_roster, build_db.TANGO, "all")
    assert out is not None
    assert out.main_holder == "Ace"
