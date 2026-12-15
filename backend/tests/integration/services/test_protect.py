from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import TANGO
from val_scout.core.evidence import Evidence
from val_scout.schemas.enums import CounterRule
from val_scout.services import protect

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Connection

CLAIMS = {rule: (Evidence.repeats, test) for rule, test in protect.CLAIMED.items()}


# the last series (s3) also vetoes lotus, so Tango's pool holds the map it plays most
@pytest.fixture(scope="module")
def league(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = build_db.tables()
    rows["vetoes"].append(
        {"series_id": "s3", "seq": 9, "team_id": build_db.OSCAR, "action": "ban", "map": "lotus"}
    )
    engine = build_db.write(tmp_path_factory.mktemp("protect") / "build.duckdb", rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def test_the_best_map_is_taken_by_the_opponents_first_ban_x_of_n_series(
    league: Connection,
) -> None:
    out = protect.build(league, TANGO, "all", CLAIMS)
    assert out is not None
    found = {s.why: s for s in out.suggestions}
    best = found[CounterRule.best_win_rate]
    assert (best.subject, best.action, best.evidence) == ("lotus", "ban", Evidence.repeats)
    assert (best.rate.x, best.rate.n, best.rate.unit) == (2, 3, "series")
    assert best.test == protect.CLAIMED[CounterRule.best_win_rate]
    assert best.league is not None
    assert (best.league.x, best.league.n) == (0, 0)


def test_a_window_without_vetoes_stores_nothing(league: Connection) -> None:
    assert protect.build(league, TANGO, "nope", CLAIMS) is None


def test_the_best_map_needs_three_maps_and_the_most_played_five() -> None:
    record = {"lotus": (2, 3), "ascent": (1, 1)}
    assert protect.best_win_rate(record) == "lotus"
    assert protect.best_win_rate({"ascent": (1, 1)}) is None
    assert protect.most_played(record) is None
    assert protect.most_played({**record, "bind": (0, 2)}) == "lotus"
