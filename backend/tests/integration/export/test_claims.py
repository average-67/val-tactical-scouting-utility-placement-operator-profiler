import json
import shutil
from typing import TYPE_CHECKING

from sqlalchemy import text

from support.spots import spot
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import CONCENTRATION_TEST
from val_scout.dao.answers import AnswerDao
from val_scout.dao.app_schema import pack
from val_scout.dao.engine import connect
from val_scout.export import claims
from val_scout.export.marks import Marks
from val_scout.schemas.enums import Unit
from val_scout.schemas.spots import Concentration
from val_scout.services import rows

if TYPE_CHECKING:
    from pathlib import Path

    import pytest
    from sqlalchemy import Connection

    from val_scout.schemas.spots import SpotsOut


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


# the shares of the teams find together what one check finds
def test_claim_shares_find_what_one_check_finds(
    app_db: Path, shared_db3: Path, tmp_path: Path
) -> None:
    bad = tmp_path / "bad.duckdb"
    shutil.copy(app_db, bad)
    app, build = connect(bad, read_only=False), connect(shared_db3, read_only=True)
    try:
        for team in ("alpha", "beta"):
            habits = AnswerDao(app).get("habits", team=team, window="all", map="lotus")
            assert isinstance(habits, dict)
            next(h for h in habits["habits"] if h["key"] == "pistol")["rate"]["x"] += 1
            with app.begin() as db:
                db.execute(
                    text(
                        "UPDATE answers SET payload = :p WHERE feature = 'habits' AND team = :t "
                        "AND \"window\" = 'all' AND map = 'lotus'"
                    ),
                    {"p": pack(json.dumps(habits)), "t": team},
                )
        whole = claims.check(app, build)
        shares = [f for k in range(2) for f in claims.check(app, build, share=(k, 2))]
    finally:
        app.dispose()
        build.dispose()
    assert {f.where.split("/")[0] for f in whole} == {"alpha", "beta"}
    assert sorted(shares, key=repr) == sorted(whole, key=repr)


# the recount applies the markers the export writes: a recounted spot carries its concentration
# marker, so a stored sheet that carries it is not a mismatch (8e7c662)
def test_the_recount_applies_the_export_markers_to_spots(
    shared_db3: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = claims.spots.build

    def with_concentration(conn: Connection, team: str, window: str, m: str) -> SpotsOut | None:
        out = real(conn, team, window, m)
        if out is None:
            return None
        rate = Rate(x=4, n=8, unit=Unit.rounds)
        plain = spot(1, 4, 8).model_copy(
            update={
                "concentration": Concentration(
                    evidence=Evidence.history, test=CONCENTRATION_TEST, top=rate, warn=False
                )
            }
        )
        return out.model_copy(update={"spots": [plain]})

    monkeypatch.setattr(claims.spots, "build", with_concentration)
    build = connect(shared_db3, read_only=True)
    try:
        with build.connect() as conn:
            ids = rows.team_ids(conn)
            shown = claims.settled(conn, ids)
            window = next(w for (_, w, _, _) in shown)
            teams = sorted({t for (t, w, _, _) in shown if w == window})
            marks = Marks(concentration=Evidence.repeats)
            marked = claims.recount(conn, window, teams, shown, marks)
            plain = claims.recount(conn, window, teams, shown)
    finally:
        build.dispose()

    def seen(found: dict) -> set[Evidence]:
        return {
            s.concentration.evidence
            for r in found.values()
            for _, out in r.maps.values()
            if out
            for s in out.spots
            if s.concentration
        }

    assert seen(marked) == {Evidence.repeats}
    assert seen(plain) == {Evidence.history}
