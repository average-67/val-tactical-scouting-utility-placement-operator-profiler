from datetime import timedelta
from typing import TYPE_CHECKING

import psycopg
import pytest

from fake_files import FakeMatch, FakeTeam, day
from fake_grid import FakeGrid
from grid_loader import update
from grid_loader.database.known import EmptyDatabaseError
from grid_loader.grid.client import GridError
from grid_loader.settings import Folders
from world import BLUE, GREEN, RED, TODAY, World, content, last_log, one

if TYPE_CHECKING:
    from pathlib import Path

    from fake_files import Json

TOMORROW = TODAY + timedelta(days=1)
STRANGER = FakeTeam("50", "Stranger")


@pytest.fixture(autouse=True)
def _no_waiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("time.sleep", lambda _: None)


@pytest.fixture
def world(tmp_path: Path, url: str) -> World:
    world = World(tmp_path, url)
    world.load()
    return world


@pytest.fixture
def grid(world: World) -> FakeGrid:
    return FakeGrid(matches=[*world.hackathon, *world.open_access])


def _new_match() -> FakeMatch:
    return FakeMatch("x1", BLUE, GREEN, TODAY + timedelta(hours=1))


def test_a_night_adds_only_new_matches(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    before = content(db)
    grid.matches.append(_new_match())
    night = update.load_new(world.url, grid, TOMORROW)
    assert (night.added, night.changed, night.removed) == (1, 0, 0)
    assert "x1" in grid.downloaded
    assert "h1" not in grid.downloaded
    after = content(db)
    assert all(set(rows) <= set(after[name]) for name, rows in before.items())
    again = update.load_new(world.url, grid, TOMORROW + timedelta(hours=1))
    assert again.written == 0
    assert content(db) == after


def test_a_night_gives_the_same_tables_as_a_full_load(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    grid.matches.append(_new_match())
    update.load_new(world.url, grid, TOMORROW)
    by_night = content(db)
    world.open_access.append(grid.matches[-1])
    world.listed_at = TOMORROW
    assert world.load().written == 0
    assert content(db) == by_night


def test_with_only_a_key_the_first_night_brings_what_the_folder_has(
    tmp_path: Path, url: str, db: psycopg.Connection
) -> None:
    world = World(tmp_path, url)
    update.load(url, Folders(world.folders().hackathon, None))
    grid = FakeGrid(matches=[*world.hackathon, *world.open_access])
    assert update.load_new(url, grid, TODAY).added == len(world.open_access)
    assert "first time" in last_log(db)[1]
    assert "h1" not in grid.downloaded
    by_key = content(db)
    assert world.load().written == 0
    assert content(db) == by_key
    grid.downloaded.clear()
    update.load_new(url, grid, TODAY + timedelta(hours=1))
    assert "o1" not in grid.downloaded


def test_a_match_that_waited_gets_its_result_and_keeps_its_number(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    (planned,) = one(db, "select id from matches where status = 'planned'")
    night = update.load_new(world.url, grid, day(6, 7))
    assert (night.added, night.changed) == (0, 1)
    assert one(db, "select status::text from matches where id = %s", planned) == ("played",)


def test_a_team_met_for_the_first_time_brings_its_other_matches(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    grid.matches += [
        FakeMatch("s1", STRANGER, GREEN, day(2, 1), updated_at=day(2, 2)),
        FakeMatch("s2", STRANGER, FakeTeam("60", "Far"), day(2, 8), updated_at=day(2, 9)),
        FakeMatch("s3", RED, STRANGER, TODAY + timedelta(hours=2)),
    ]
    assert update.load_new(world.url, grid, TOMORROW).added == 3
    assert "1 teams met for the first time" in last_log(db)[1]


def test_a_match_that_cannot_be_read_is_asked_for_again(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    before = content(db)
    grid.matches.append(_new_match())
    grid.silent = frozenset({"x1"})
    update.load_new(world.url, grid, TOMORROW)
    status, message = last_log(db)
    assert status == "completed"
    assert "could not be read" in message
    assert "x1" not in message
    played = "select count(*) from matches where status = 'played'"
    assert one(db, played) == (4,)
    assert content(db)["public.games"] == before["public.games"]
    assert one(
        db, "select grid_checked_at from data_loading.load_logs order by id desc limit 1"
    ) == (TODAY,)
    grid.silent = frozenset()
    update.load_new(world.url, grid, TOMORROW)
    assert one(db, played) == (5,)


def test_a_played_match_grid_does_not_give_any_more_stays(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    before = content(db)
    grid.silent = frozenset({"o1", "o2"})
    assert update.load_new(world.url, grid, TOMORROW).written == 0
    assert content(db) == before


def test_when_grid_does_not_answer_nothing_is_saved(world: World, db: psycopg.Connection) -> None:
    class Broken(FakeGrid):
        def ask(self, url: str, query: str) -> Json:
            raise GridError("no answer")

    before = content(db)
    with pytest.raises(GridError):
        update.load_new(world.url, Broken(), TOMORROW)
    assert last_log(db) == ("failed", "no answer")
    assert content(db) == before


def test_the_open_fields_are_remembered(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    grid.matches.append(_new_match())
    update.load_new(world.url, grid, TOMORROW)
    names = [name for (name,) in db.execute("select name from data_loading.grid_fields")]
    assert any(name.startswith("state-v3.40.") for name in names)


def test_a_new_team_with_a_known_name_is_told(
    world: World, grid: FakeGrid, db: psycopg.Connection
) -> None:
    grid.matches.append(FakeMatch("y1", BLUE, FakeTeam("70", "Green"), TODAY + timedelta(hours=3)))
    update.load_new(world.url, grid, TOMORROW)
    assert "NEW TEAM WITH A KNOWN NAME: Green" in last_log(db)[1]
    assert one(db, "select count(*) from teams where name = 'Green'") == (2,)


def test_a_night_needs_a_filled_database(url: str) -> None:
    with pytest.raises(EmptyDatabaseError, match="grid-loader load"):
        update.load_new(url, FakeGrid(), TOMORROW)
