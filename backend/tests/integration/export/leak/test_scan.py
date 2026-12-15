# The leak scan over a seeded app database: each rule catches its leak.

from collections import Counter
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import delete, insert, text

from val_scout.dao.app_schema import answers, metadata
from val_scout.dao.build_store import write
from val_scout.dao.engine import connect
from val_scout.export.leak.payload import NOTHING
from val_scout.export.leak.scan import scan

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Engine


@pytest.fixture
def tmp_app_db(tmp_path: Path) -> Iterator[Engine]:
    path = tmp_path / "app.duckdb"
    write({}, path, metadata)
    app = connect(path, read_only=False)
    yield app
    app.dispose()


def insert_answer(app: Engine, payload: object) -> None:
    with app.begin() as db:
        db.execute(insert(answers).values(feature="habits", team="alpha", payload=payload))


def rules(app: Engine) -> list[str]:
    return [f.rule for f in scan(app)]


def test_scan_of_an_empty_db_is_clean(tmp_app_db: Engine) -> None:
    assert scan(tmp_app_db) == []


def test_findings_never_echo_rejected_identifiers_in_their_locations(tmp_app_db: Engine) -> None:
    identifier = "2843071"
    with tmp_app_db.begin() as db:
        db.execute(insert(answers).values(feature="habits", team=identifier, payload={"a": 1}))

    assert all(identifier not in f.where for f in scan(tmp_app_db))


def test_scan_catches_grid_id(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"note": "2843071"})
    assert rules(tmp_app_db) == ["grid_id"]


def test_scan_catches_forbidden_column(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"game_id": "abc"})
    assert rules(tmp_app_db) == ["forbidden_column"]


def test_scan_reads_a_table_outside_the_schema(tmp_app_db: Engine) -> None:
    with tmp_app_db.begin() as db:
        db.execute(text("CREATE TABLE extra (team_id VARCHAR, note VARCHAR)"))
        db.execute(text("INSERT INTO extra VALUES ('x', '2843071')"))
    assert sorted(rules(tmp_app_db)) == ["forbidden_column", "grid_id"]


def test_scan_catches_a_single_series_veto_order(tmp_app_db: Engine) -> None:
    steps = [{"action": "ban", "map": "bind", "by": "team"}]
    with tmp_app_db.begin() as db:
        body = {"maps": [], "after": [], "recent": [{"steps": steps}]}
        db.execute(insert(answers).values(feature="veto", team="alpha", payload=body))
    assert rules(tmp_app_db) == ["veto_sequence"]


def counter(n: int, near: int) -> dict[str, object]:
    hit = {"x": 3, "n": n, "unit": "rounds"}
    found = [{"ability": "flash", "count": {"x": near, "n": 40, "unit": "casts"}}]
    return {"map": "lotus", "spot_cell": 7, "ability": "smoke", "clear_with": found, "hit": hit}


@pytest.mark.parametrize(
    ("feature", "body", "found"),
    [
        ("matchup", counter(12, 9), []),
        ("matchup", counter(5, 9), ["thin_counter"]),
        ("matchup", counter(12, 3), ["thin_near"]),
        ("counters", counter(5, 9), ["thin_counter"]),
    ],
)
def test_scan_catches_a_thin_counter_or_near_count(
    tmp_app_db: Engine, feature: str, body: dict, found: list[str]
) -> None:
    with tmp_app_db.begin() as db:
        values = {"feature": feature, "team": "alpha", "opponent": "beta"}
        db.execute(insert(answers).values(**values, payload={"counters": [body]}))
    assert rules(tmp_app_db) == found


def test_scan_allows_an_evidence_marker_and_refuses_an_evidence_list(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"evidence": "history"})
    assert rules(tmp_app_db) == []
    with tmp_app_db.begin() as db:
        db.execute(delete(answers))
    insert_answer(tmp_app_db, {"evidence": ["a", "b"]})
    assert rules(tmp_app_db) == ["forbidden_column"]


def test_the_shares_of_a_scan_find_what_one_scan_finds(tmp_app_db: Engine) -> None:
    leak = {"game_id": "g"}
    with tmp_app_db.begin() as db:
        for team in ("alpha", "bravo", "charlie", "delta", "echo"):
            db.execute(insert(answers).values(feature="habits", team=team, payload=leak))

    whole = Counter(scan(tmp_app_db))
    shares = Counter(f for k in range(3) for f in scan(tmp_app_db, NOTHING, (k, 3)))

    assert whole == shares
    assert {f.table for f in whole} == {"answers"}
