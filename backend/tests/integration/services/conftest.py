from typing import TYPE_CHECKING

import pytest

from support import build_db, synthetic

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Connection


# the made-up league of support/build_db.py, one connection per module
@pytest.fixture(scope="module")
def league(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    engine = build_db.write(tmp_path_factory.mktemp("league") / "build.duckdb")
    with engine.connect() as conn:
        yield conn
    engine.dispose()


# the made-up spot league of support/synthetic.py in a build database
@pytest.fixture(scope="session")
def spot_league(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = synthetic.tables()
    for r in rows["game_team"]:
        r |= {"map": synthetic.MAP, "event": "Cup 2025"}
    # O2 casts its barrier orb at (3000, 3000) in rounds 1-3 of one map only
    orb = next(c for c in rows["casts"] if c["ability"] == "barrier-orb")
    rows["casts"] += [orb | {"round": r, "x": 3000.0, "y": 3000.0} for r in (1, 2, 3)]
    engine = build_db.write(tmp_path_factory.mktemp("spot-league") / "build.duckdb", rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()
