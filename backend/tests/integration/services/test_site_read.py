# The site read over the made-up league of support/site_league.py.

from collections import Counter
from typing import TYPE_CHECKING

import pytest

from support import build_db, site_league
from support.build_db import OSCAR, TANGO
from val_scout.core.evidence import Evidence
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


def test_the_read_counts_every_round_of_a_cell(read: Connection) -> None:
    out = site_read.build(read, TANGO, "all", "lotus")
    assert out is not None
    assert out.cells[0].rounds.n == 12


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


def test_a_cell_of_one_round_is_listed() -> None:
    found = {
        (20, "East site"): Counter({"East site": 8}),
        (20, "West site"): Counter({"East site": 1}),
        (40, "mixed"): Counter({"East site": 5, "West site": 3}),
    }
    out = site_read.cells_of("lotus", found)
    assert [(c.by_s, c.area, c.rounds.x, c.rounds.n) for c in out] == [
        (20, "East site", 8, 9),
        (20, "West site", 1, 9),
        (40, "mixed", 8, 8),
    ]


@pytest.fixture(scope="module")
def cast_read(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = site_league.tables()
    here, there = site_league.at(site_league.EAST), site_league.at(site_league.WEST)
    for g in site_league.KEPT:
        for team, rounds, spots in (
            (
                TANGO,
                site_league.MORE[TANGO],
                [(2.0, here), (3.0, here), (4.0, here), (12.0, there)],
            ),
            (OSCAR, site_league.MORE[OSCAR], [(2.0, there), (3.0, there), (60.0, there)]),
        ):
            rows["casts"] += [
                {"game_id": g, "round": r, "t": t, "player_id": f"{team}-0", "team_id": team}
                | {"side": "attacker", "ability": "trapwire", "x": xy[0], "y": xy[1]}
                | {"precise": True, "slot": None, "agent": "killjoy"}
                for r in rounds
                for t, xy in spots
            ]
    engine = build_db.write(tmp_path_factory.mktemp("cast-read") / "build.duckdb", rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def test_three_casts_in_an_area_before_the_cut_name_the_read(cast_read: Connection) -> None:
    out = site_read.build(cast_read, TANGO, "all", "lotus")
    assert out is not None
    early = [c for c in out.cells if c.by_s < 20]
    assert [(c.by_s, c.area, c.rounds.x, c.rounds.n) for c in early] == [
        (5, "East site", 12, 12),
        (10, "East site", 12, 12),
        (15, "East site", 12, 12),
    ]
    assert {c.test for c in early} == {"site_read_casts"}
    assert all(c.test is None for c in out.cells if c.by_s >= 20)


def test_two_casts_do_not_name_an_area_and_a_late_cast_is_never_read(cast_read: Connection) -> None:
    out = site_read.build(cast_read, OSCAR, "all", "lotus")
    assert out is not None
    early = [(c.by_s, c.area) for c in out.cells if c.by_s < 20]
    assert early == [(5, "mixed"), (10, "mixed"), (15, "mixed")]


def test_the_cast_markers_reach_the_cells(cast_read: Connection) -> None:
    out = site_read.build(
        cast_read, TANGO, "all", "lotus", site_read.Markers(casts=Evidence.repeats)
    )
    assert out is not None
    assert {c.evidence for c in out.cells if c.by_s < 20} == {Evidence.repeats}
