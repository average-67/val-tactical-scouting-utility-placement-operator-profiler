# The app database's DAOs over a small seeded database.

from typing import TYPE_CHECKING

import pytest
from sqlalchemy import insert

from val_scout.dao.answers import AnswerDao
from val_scout.dao.app_schema import answers, catalog_windows, manifest, metadata
from val_scout.dao.build_store import write
from val_scout.dao.counters import CounterDao
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Engine


@pytest.fixture
def app(tmp_path: Path) -> Iterator[Engine]:
    path = tmp_path / "app.duckdb"
    write({}, path, metadata)
    engine = connect(path, read_only=False)
    with engine.begin() as db:
        db.execute(insert(answers).values(feature="spots", team="alpha", map="lotus", payload=[1]))
        db.execute(insert(manifest).values(key="us", value=["cloud9"]))
        db.execute(insert(catalog_windows).values(team="alpha", window="all", games=4))
    yield engine
    engine.dispose()


def test_an_answer_is_found_by_its_key_and_none_otherwise(app: Engine) -> None:
    dao = AnswerDao(app)
    assert dao.get("spots", team="alpha", map="lotus", opponent=None) == [1]
    assert dao.get("spots", team="alpha") is None
    with pytest.raises(TypeError, match="not an answer key"):
        dao.get("spots", team="alpha", round="1")


def test_a_snapshot_answers_like_the_dao_for_the_features_it_holds(app: Engine) -> None:
    dao = AnswerDao(app)
    snapshot = dao.snapshot(["spots"])
    for key in ({"team": "alpha", "map": "lotus"}, {"team": "alpha"}, {"team": "beta"}):
        assert snapshot.get("spots", **key) == dao.get("spots", **key)
    assert dao.snapshot(["veto"]).get("spots", team="alpha", map="lotus") is None
    with pytest.raises(TypeError, match="not an answer key"):
        snapshot.get("spots", round="1")


def test_the_manifest(app: Engine) -> None:
    dao = AnswerDao(app)
    assert dao.manifest("us") == ["cloud9"]
    assert dao.manifest("nothing") is None


def test_a_map_without_cells_has_none(app: Engine) -> None:
    assert CounterDao(app).outline("lotus") == []
    assert CounterDao(app).labels("lotus") == []


def test_of_team_reads_what_get_reads_without_opponent_slices(app: Engine) -> None:
    rows = [
        {"feature": "spots", "team": "alpha", "window": "all", "map": "bind", "payload": [2]},
        {"feature": "veto", "team": "alpha", "window": "all", "payload": {"v": 1}},
        {"feature": "veto", "team": "alpha", "window": "all", "opponent": "beta", "payload": [9]},
        {"feature": "veto", "team": "alpha", "window": "2026", "payload": [8]},
        {"feature": "habits", "team": "alpha", "window": "all", "payload": [7]},
    ]
    with app.begin() as db:
        db.execute(insert(answers), [{"opponent": "", "map": ""} | r for r in rows])
    dao = AnswerDao(app)
    found = dao.of_team(["spots", "veto"], "alpha", "all")

    for feature, m in (("spots", "bind"), ("spots", "lotus"), ("veto", None), ("spots", None)):
        key = {"team": "alpha", "window": "all", "map": m}
        assert found.get(feature, **key) == dao.get(feature, **key)
    assert found.get("veto", team="alpha", window="all") == {"v": 1}
    assert found.get("habits", team="alpha", window="all") is None  # not asked for
