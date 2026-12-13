import json
import shutil
from typing import TYPE_CHECKING

from sqlalchemy import text

from val_scout.dao.answers import AnswerDao
from val_scout.dao.app_schema import pack
from val_scout.dao.engine import connect
from val_scout.export import claims

if TYPE_CHECKING:
    from pathlib import Path


def test_sheet_claims_match_build(app_db: Path, shared_db3: Path) -> None:
    app, build = connect(app_db, read_only=True), connect(shared_db3, read_only=True)
    try:
        assert claims.check(app, build) == []
    finally:
        app.dispose()
        build.dispose()


# a stored pistol figure that no longer matches the build database fails the sheet it is on
def test_a_changed_stored_figure_is_a_claim_mismatch(
    app_db: Path, shared_db3: Path, tmp_path: Path
) -> None:
    bad = tmp_path / "bad.duckdb"
    shutil.copy(app_db, bad)
    app, build = connect(bad, read_only=False), connect(shared_db3, read_only=True)
    try:
        habits = AnswerDao(app).get("habits", team="alpha", window="all", map="lotus")
        assert isinstance(habits, dict)
        pistol = next(h for h in habits["habits"] if h["key"] == "pistol")
        pistol["rate"]["x"] += 1
        with app.begin() as db:
            db.execute(
                text(
                    "UPDATE answers SET payload = :p WHERE feature = 'habits' AND team = 'alpha' "
                    "AND \"window\" = 'all' AND map = 'lotus'"
                ),
                {"p": pack(json.dumps(habits))},
            )
        found = claims.check(app, build)
    finally:
        app.dispose()
        build.dispose()
    assert found
    assert {(f.table, f.rule) for f in found} == {("sheet", "claim_mismatch")}
    assert all(f.where.startswith("alpha/all/") and f.where.endswith("/lotus") for f in found)
