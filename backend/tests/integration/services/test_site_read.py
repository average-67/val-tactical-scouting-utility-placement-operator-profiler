# The site read over the made-up league of support/site_league.py.

from collections import Counter
from typing import TYPE_CHECKING

import pytest

from support import build_db, site_league
from support.build_db import OSCAR, TANGO
from val_scout.export.privacy.settle import publish
from val_scout.services import site_read

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Connection

    from val_scout.schemas.site_read import SiteReadOut


@pytest.fixture(scope="module")
def read(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    path = tmp_path_factory.mktemp("site-read") / "build.duckdb"
    engine = build_db.write(path, site_league.tables())
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def cells_of(found: SiteReadOut) -> list[tuple]:
    return [
        (c.by_s, c.area, c.rounds.x, c.rounds.n, [(h.site, h.rate.x, h.rate.n) for h in c.hits])
        for c in found.cells
    ]


def test_the_area_with_three_attackers_names_the_cell_and_the_plant_site(read: Connection) -> None:
    out = site_read.build(read, TANGO, "all", "lotus")
    assert out is not None
    assert cells_of(out) == [
        (20, "East site", 12, 12, [("East site", 12, 12)]),
        (40, "East site", 12, 12, [("East site", 12, 12)]),
    ]


def test_no_position_from_the_plant_or_after_it_feeds_the_read(read: Connection) -> None:
    out = site_read.build(read, TANGO, "all", "lotus")
    assert out is not None
    assert 60 not in {c.by_s for c in out.cells}
    other = site_read.build(read, OSCAR, "all", "lotus")
    assert other is not None
    assert cells_of(other) == [(20, "mixed", 12, 12, [("West site", 12, 12)])]


def test_the_league_is_every_other_team(read: Connection) -> None:
    mine, theirs = (
        site_read.build(read, TANGO, "all", "lotus"),
        site_read.build(read, OSCAR, "all", "lotus"),
    )
    assert mine is not None
    assert theirs is not None
    assert mine.league == theirs.cells
    assert theirs.league == mine.cells


def test_a_published_read_has_no_single_round_cell(read: Connection) -> None:
    out = site_read.build(read, TANGO, "all", "lotus")
    assert out is not None
    body = publish(out)
    assert isinstance(body, dict)
    assert body["cells"][0]["rounds"]["n"] == 12


# a Last N window is compared with the league of the window `rows.league_window` names
def test_the_league_of_a_last_window_is_read_in_its_league_window(
    read: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[tuple[str, str]] = []

    def league_window(_conn: Connection, team: str, window: str) -> str:
        asked.append((team, window))
        return "cup-2025"

    monkeypatch.setattr(site_read.rows, "league_window", league_window)
    out = site_read.build(read, TANGO, "all", "lotus")
    other = site_read.build(read, OSCAR, "cup-2025", "lotus")
    assert out is not None
    assert other is not None
    assert asked[0] == (TANGO, "all")
    assert out.league == other.cells


def test_a_map_without_plant_positions_has_no_read(read: Connection) -> None:
    assert site_read.build(read, TANGO, "all", "ascent") is None


def test_only_cells_of_8_rounds_or_more_are_listed() -> None:
    found = {
        (20, "East site"): Counter({"East site": 8}),
        (20, "West site"): Counter({"East site": 1}),
        (40, "mixed"): Counter({"East site": 5, "West site": 3}),
    }
    out = site_read.cells_of("lotus", found)
    assert [(c.by_s, c.area, c.rounds.x, c.rounds.n) for c in out] == [
        (20, "East site", 8, 9),
        (40, "mixed", 8, 8),
    ]
