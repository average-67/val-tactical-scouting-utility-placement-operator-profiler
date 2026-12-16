from typing import TYPE_CHECKING

import pytest

from support import build_db, ledger_league
from val_scout.core.evidence import Evidence
from val_scout.core.rules import CARD_HOLDS_TEST, CONCENTRATION_TEST, REVIEW_LINES_TEST
from val_scout.evaluate import review as review_test
from val_scout.services import review as review_service
from val_scout.services import rows
from val_scout.services.ledger import Ledger

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


@pytest.fixture(scope="module")
def conn(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    path: Path = tmp_path_factory.mktemp("review") / "build.duckdb"
    engine = build_db.write(path, ledger_league.tables())
    with engine.connect() as found:
        yield found
    engine.dispose()


def test_the_tests_count_lines_spots_and_cards_with_their_baselines(conn: Connection) -> None:
    notes = {str(n.key): n for n in review_test.holdout(Ledger(conn, rows.units(conn)))}
    assert set(notes) == {REVIEW_LINES_TEST, CONCENTRATION_TEST, CARD_HOLDS_TEST}
    lines = notes[REVIEW_LINES_TEST]
    assert lines.hit is not None
    assert lines.league is not None
    assert (lines.hit.x, lines.hit.n, lines.league.n) == (4, 5, 5)
    assert lines.hit.unit == "lines"


def test_the_review_lists_each_series_with_its_lines_and_the_marker(conn: Connection) -> None:
    stored = review_service.build(conn, Evidence.repeats)
    assert set(stored) == {"t"}
    series = {r.key: r for r in stored["t"].series}
    assert set(series) == {
        "2025-02-04-o-t",
        "2025-02-05-o-t",
        "2025-02-06-o-t",
        "2025-02-07-o-t",
        "2025-02-08-o-t",
    }
    held = series["2025-02-07-o-t"]
    assert (held.evidence, held.test, held.opponent) == (Evidence.repeats, REVIEW_LINES_TEST, "o")
    assert (held.held.x, held.held.n, held.league.x) == (1, 1, 0)
    assert series["2025-02-08-o-t"].held.x == 0


def test_the_index_is_newest_first(conn: Connection) -> None:
    index = review_service.index(review_service.build(conn, Evidence.history)["t"])
    assert [m.date for m in index.matches] == sorted((m.date for m in index.matches), reverse=True)
