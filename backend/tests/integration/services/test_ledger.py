from typing import TYPE_CHECKING

import pytest

from support import build_db, ledger_league
from val_scout.services import rows
from val_scout.services.ledger import Ledger

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


@pytest.fixture(scope="module")
def ledger_conn(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    path: Path = tmp_path_factory.mktemp("ledger") / "build.duckdb"
    engine = build_db.write(path, ledger_league.tables())
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def _lines(conn: Connection) -> dict[str, list]:
    found: dict[str, list] = {}
    for line in Ledger(conn, rows.units(conn)).lines():
        found.setdefault(line.series, []).append(line)
    return found


def test_a_spot_with_history_is_a_line_and_is_held_when_cast_again(
    ledger_conn: Connection,
) -> None:
    found = _lines(ledger_conn)
    line = found["st7"][0]
    assert line.team == ledger_league.T
    assert line.spot == ("trapwire", 5, 5)
    assert (line.rounds, line.side_rounds, line.held) == (24, 72, True)


def test_a_line_not_cast_in_the_played_map_is_not_held(ledger_conn: Connection) -> None:
    line = _lines(ledger_conn)["st8"][0]
    assert (line.rounds, line.held) == (26, False)


def test_the_league_guess_counts_other_teams_earlier_maps_only(ledger_conn: Connection) -> None:
    line = _lines(ledger_conn)["st7"][0]
    assert (line.league_x, line.league_n) == (5, 25)
    first = _lines(ledger_conn)["st4"][0]
    assert (first.league_x, first.league_n) == (5, 25)


def test_no_line_without_three_earlier_maps_and_series(ledger_conn: Connection) -> None:
    assert set(_lines(ledger_conn)) == {"st4", "st5", "st6", "st7", "st8"}


def test_a_line_never_sees_its_own_series_or_a_later_one(ledger_conn: Connection) -> None:
    for series, lines in _lines(ledger_conn).items():
        later = int(series[2:])
        assert all(line.rounds <= 4 * (later - 1) for line in lines), series


def test_a_spot_is_checked_against_the_event_that_follows_the_history(
    ledger_conn: Connection,
) -> None:
    found = list(Ledger(ledger_conn, rows.units(ledger_conn)).concentrations())
    assert found == [("T", True, 16, True), ("T", True, 24, True)]


def test_a_card_holds_in_the_newer_event_and_is_missed_in_the_one_after(
    ledger_conn: Connection,
) -> None:
    found = list(Ledger(ledger_conn, rows.units(ledger_conn)).cards())
    assert found == [("T", True, False)]


def test_a_map_without_a_cast_is_a_miss(tmp_path: Path) -> None:
    data = ledger_league.tables()
    data["casts"] = [c for c in data["casts"] if c["game_id"] != "t8"]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            (line,) = _lines(conn)["st8"]
    finally:
        engine.dispose()
    assert (line.rounds, line.held) == (26, False)
