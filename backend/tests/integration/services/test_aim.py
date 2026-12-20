from typing import TYPE_CHECKING

import pytest

from support import aim_league, build_db
from val_scout.evaluate import aim as aim_test
from val_scout.services import aim, rows

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


@pytest.fixture(scope="module")
def aim_conn(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    path: Path = tmp_path_factory.mktemp("aim") / "build.duckdb"
    engine = build_db.write(path, aim_league.tables())
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def test_an_event_after_three_series_of_one_aim_is_judged_against_the_league(
    aim_conn: Connection,
) -> None:
    found = list(aim.trials(aim_conn, rows.units(aim_conn)))
    assert [(t.team, t.hit, t.n, t.league) for t in found] == [
        ("T", 3, 3, 0.5),
        ("T", 0, 3, 0.5),
    ]


def test_the_holdout_counts_aimed_casts_against_the_league_share(aim_conn: Connection) -> None:
    (note,) = aim_test.holdout(aim_conn, rows.units(aim_conn))
    assert note.key == "aim_direction"
    assert note.hit
    assert note.league
    assert (note.hit.count, note.hit.total, note.league.count, note.league.total) == (3, 6, 3, 6)
