# The app database's DAOs over a small seeded database.

from typing import TYPE_CHECKING

import pytest
from sqlalchemy import insert

from val_scout.core.errors import NotFound
from val_scout.dao.answers import AnswerDao, AnswerKey
from val_scout.dao.app import AppDao
from val_scout.dao.app_schema import (
    ANSWER_KEY,
    answers,
    catalog_windows,
    manifest,
    metadata,
    suppressed,
)
from val_scout.dao.build_store import write
from val_scout.dao.counters import CounterDao
from val_scout.dao.engine import connect
from val_scout.schemas.enums import ErrorCode, Feature, Weapon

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


def test_an_answer_key_has_the_columns_in_order_and_empty_parts() -> None:
    assert AnswerKey._fields == ANSWER_KEY
    key = AnswerKey.of("spots", team="alpha", window="all", map=None)
    assert tuple(key) == ("spots", "alpha", "all", "", "")
    assert AnswerKey.of_row({"feature": "veto", "team": "alpha", "map": None, "payload": b""}) == (
        "veto",
        "alpha",
        "",
        "",
        None,
    )
    assert AnswerKey.of("spots", map="lotus", opponent="beta").cut() == {
        "map": "lotus",
        "opponent": "beta",
    }
    assert key.cut() == {}
    with pytest.raises(TypeError, match=r"not an answer key: \['round'\]"):
        AnswerKey.of("spots", round="1")


def test_read_returns_the_answer_or_a_404_naming_the_cut(app: Engine) -> None:
    with app.begin() as db:
        db.execute(
            insert(suppressed).values(
                feature="veto", team="alpha", window="all", opponent="", map="lotus"
            )
        )
    dao = AnswerDao(app)
    assert dao.read(AnswerKey.of("spots", team="alpha", map="lotus")) == [1]
    cut = AnswerKey.of("veto", team="alpha", window="all", map="lotus", opponent="beta")
    with pytest.raises(NotFound) as none:
        dao.read(cut, weapon=Weapon.outlaw)
    assert none.value.code == ErrorCode.no_games_in_window
    assert list(none.value.params.items()) == [
        ("team", "alpha"),
        ("window", "all"),
        ("map", "lotus"),
        ("opponent", "beta"),
        ("weapon", Weapon.outlaw),
    ]
    few = AnswerKey.of("veto", team="alpha", window="all", map="lotus")
    with pytest.raises(NotFound) as floor:
        dao.read(few, weapon=Weapon.operator)
    assert floor.value.code == ErrorCode.below_privacy_floor
    assert "weapon" not in floor.value.params
    with pytest.raises(NotFound) as outlaw:
        dao.read(few, weapon=Weapon.outlaw)
    assert list(outlaw.value.params.items()) == [
        ("team", "alpha"),
        ("window", "all"),
        ("feature", "veto"),
        ("map", "lotus"),
        ("weapon", Weapon.outlaw),
    ]
    assert list(floor.value.params.items()) == [
        ("team", "alpha"),
        ("window", "all"),
        ("feature", "veto"),
        ("map", "lotus"),
    ]


# floor first, then a feature the data never recorded (the team has an overview), then none
def test_read_tells_floor_from_not_recorded_from_no_games(app: Engine) -> None:
    with app.begin() as db:
        db.execute(
            insert(answers).values(feature="overview", team="alpha", window="all", payload=[3])
        )
        db.execute(insert(suppressed).values(feature="players", team="alpha", window="all"))
    dao = AnswerDao(app)

    def outcome(feature: str, team: str = "alpha", **cut: str) -> tuple[str, list]:
        with pytest.raises(NotFound) as e:
            dao.read(AnswerKey.of(feature, team=team, window="all", **cut))
        return e.value.code, list(e.value.params.items())

    base = [("team", "alpha"), ("window", "all"), ("feature", "veto")]
    assert outcome("veto") == (ErrorCode.not_recorded, base)
    # no overview is stored for an opponent slice: nothing to say the team has games there
    assert outcome("veto", opponent="beta")[0] == ErrorCode.no_games_in_window
    assert outcome("players")[0] == ErrorCode.below_privacy_floor
    # an answer that can be legitimately absent (a weapon never held) is not "never recorded"
    assert outcome("operator_outlaw")[0] == ErrorCode.no_games_in_window
    assert outcome("veto", team="gamma") == (
        ErrorCode.no_games_in_window,
        [("team", "gamma"), ("window", "all")],
    )


def test_a_page_reads_its_team_and_window_and_refuses_what_it_did_not_ask_for(
    app: Engine,
) -> None:
    with app.begin() as db:
        db.execute(
            insert(answers).values(
                feature="spots", team="alpha", window="all", opponent="", map="bind", payload=[2]
            )
        )
    page = AnswerDao(app).page(["spots"], "alpha", "all")
    assert page.get(Feature.spots, "bind") == [2]
    assert page.get(Feature.spots, "lotus") is None
    with pytest.raises(ValueError, match="not read for this page"):
        page.get(Feature.veto, None)
    # a page over a whole snapshot (the claim check) reads any feature, missing ones as None
    whole = AnswerDao(app).snapshot(["spots"]).page("alpha", "all")
    assert whole.get(Feature.spots, "bind") == [2]
    assert whole.get(Feature.veto, None) is None


# the shares of the leak scan read every answer row once, whatever their sizes
def test_scan_shares_read_every_answer_row_once(app_db: Path) -> None:
    app = connect(app_db, read_only=True)
    try:
        dao = AppDao(app)

        def answer_rows(share: tuple[int, int]) -> list[tuple]:
            found = next(r for name, _, r in dao.rows(share) if name == "answers")
            return [tuple(sorted(r.items())) for r in found]

        whole = sorted(answer_rows((0, 1)))
        parts = [answer_rows((k, 3)) for k in range(3)]
        assert sorted(r for part in parts for r in part) == whole
        assert sum(1 for p in parts if p) > 1
    finally:
        app.dispose()
