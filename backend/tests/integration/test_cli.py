from typing import TYPE_CHECKING

from support.client import client_of
from support.world import evaluation_of, three_team_league
from val_scout.cli import main
from val_scout.core.numbers.evidence import Evidence
from val_scout.dao.loads import read_evaluation
from val_scout.dao.store import connect
from val_scout.evaluate import evaluation as suites

if TYPE_CHECKING:
    from pathlib import Path

    import pytest

    from conftest import Save


def test_evaluate_writes_the_page_and_saves_what_the_app_serves(
    save: Save, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    url = save(three_team_league())
    monkeypatch.setenv("DATABASE_URL", url)
    tested = evaluation_of(protect_best_win_rate=Evidence.repeats)
    monkeypatch.setattr(suites, "run", lambda *_: tested)
    page = tmp_path / "evaluation.md"

    assert main(["evaluate", "--markdown", str(page)]) == 0

    assert page.read_text()
    engine = connect(url)
    try:
        assert read_evaluation(engine) == tested
    finally:
        engine.dispose()
    assert client_of(url).get("/api/accuracy").status_code == 200
