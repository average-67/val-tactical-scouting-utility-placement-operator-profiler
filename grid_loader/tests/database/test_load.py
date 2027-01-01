from dataclasses import replace
from typing import TYPE_CHECKING, LiteralString

import psycopg
import pytest

from fake_files import FakeMatch, day
from grid_loader import update
from grid_loader.database import log
from grid_loader.database import write as writer
from grid_loader.database.connection import LOCK, BusyError
from grid_loader.database.known import EmptyDatabaseError
from grid_loader.database.log import RefusedError
from grid_loader.database.write import CheckFailedError
from grid_loader.settings import Folders
from world import BLUE, GREEN, RED, World, content, last_log, one

if TYPE_CHECKING:
    from pathlib import Path

MANY = 25


@pytest.fixture
def world(tmp_path: Path, url: str) -> World:
    return World(tmp_path, url)


def _numbers(world: World) -> tuple[int, int, int, int]:
    done = world.load()
    return done.added, done.changed, done.removed, done.unchanged


def _many() -> list[FakeMatch]:
    return [
        FakeMatch(f"n{i:02}", BLUE, GREEN, day(4, 1 + i), winners=("blue",)) for i in range(MANY)
    ]


def test_a_full_load_fills_every_table_and_the_next_one_writes_nothing(
    world: World, db: psycopg.Connection
) -> None:
    assert _numbers(world) == (6, 0, 0, 0)
    before = content(db)
    empty = {name for name, rows in before.items() if not rows}
    assert empty <= {"public.evaluations", "public.evaluation_runs"}, empty
    assert _numbers(world) == (0, 0, 0, 6)
    assert content(db) == before
    assert one(db, "select count(*) from data_loading.load_log_matches") == (6,)


def test_the_numbers_of_a_hackathon_game(world: World, db: psycopg.Connection) -> None:
    world.load()
    game = "(select min(id) from games where has_timeline)"
    kill = one(
        db,
        "select happened_at, k.name, v.name, w.slug, is_headshot, cardinality(assister_ids) "
        "from events.kills e join players k on k.id = killer_id join players v on v.id = victim_id "
        f"join weapons w on w.id = weapon_id where game_id = {game} and round_number = 1",
    )
    assert kill == (10, "Blue1", "Red1", "vandal", True, 1)
    rounds = db.execute(
        "select t.name, side::text, win_type::text, is_after_timeout, decided_at, ended_at "
        "from rounds join team_rounds using (game_id, round_number) join teams t on t.id = team_id "
        f"where is_winner and game_id = {game} order by round_number"
    ).fetchall()
    assert rounds == [
        ("Blue", "attacker", "explosion", False, 60, 67),
        ("Red", "defender", "elimination", False, 60, 67),
        ("Blue", "attacker", "explosion", True, 60, 67),
    ]
    loadout = one(
        db,
        "select w.slug, shield::text, credits_before_buy, credits_after_buy, loadout_value, "
        "has_used_ultimate from player_rounds join players p on p.id = player_id "
        "join weapons w on w.id = primary_weapon_id "
        f"where p.name = 'Blue0' and game_id = {game} and round_number = 1",
    )
    assert loadout == ("vandal", "heavy", 4000, 100, 4400, True)
    used = db.execute(
        "select a.slug, happened_at, look_x, look_y from events.casts "
        f"join abilities a on a.id = ability_id where game_id = {game} and round_number = 2 "
        "order by happened_at"
    ).fetchall()
    assert used == [("trapwire", -10, 1, 0), ("updraft", 3, 1, 0)]
    assert one(db, f"select duration_seconds from games where id = {game}") == (3 * 97,)
    vetoes = db.execute(
        "select action::text, m.slug from veto_steps v join maps m on m.id = map_id "
        f"where match_id = (select match_id from games where id = {game}) order by step_number"
    ).fetchall()
    assert vetoes == [("pick", "ascent"), ("pick", "bind"), ("decider", "haven")]


def test_matches_without_games_say_why(world: World, db: psycopg.Connection) -> None:
    world.load()
    found = db.execute(
        "select status::text, excluded_reason::text, count(*) from matches group by 1, 2"
    ).fetchall()
    assert set(found) == {
        ("played", None, 4),
        ("planned", None, 1),
        ("excluded", "marked as wrong by GRID", 1),
    }


def test_a_planned_match_that_was_played_keeps_its_number(
    world: World, db: psycopg.Connection
) -> None:
    world.load()
    (planned,) = one(db, "select id from matches where status = 'planned'")
    world.listed_at = day(6, 7)
    assert _numbers(world) == (0, 1, 0, 5)
    assert one(db, "select status::text from matches where id = %s", planned) == ("played",)


def test_only_a_changed_match_is_written_again(world: World, db: psycopg.Connection) -> None:
    world.load()
    before = content(db)
    db.execute(
        "update player_games set kills = 99 where game_id = (select min(id) from games);"
        "update data_loading.match_hashes set content_hash = 'old' where match_id = "
        "(select match_id from games order by id limit 1)"
    )
    assert content(db) != before
    assert _numbers(world) == (0, 1, 0, 5)
    assert content(db) == before


@pytest.mark.parametrize("name", ["players", "teams"])
def test_a_page_address_can_go_from_one_row_to_another(
    world: World, db: psycopg.Connection, name: LiteralString
) -> None:
    world.load()
    before = content(db)
    db.execute(
        f"create temp table saved as select * from {name} order by id limit 1;"
        f"update {name} set slug = 'another', name = 'another' where id = (select id from saved);"
        "update saved set id = 999;"
        f"insert into {name} select * from saved"
    )
    assert content(db) != before
    world.load()
    assert content(db) == before


def test_a_large_change_needs_a_reason(world: World, db: psycopg.Connection) -> None:
    world.open_access = _many()
    world.load()
    before = content(db)
    world.open_access = world.open_access[: MANY // 2]
    with pytest.raises(RefusedError, match="would be removed"):
        world.load()
    assert content(db) == before
    assert last_log(db)[0] == "refused"
    world.open_access = _many()
    db.execute("update data_loading.match_hashes set content_hash = 'old'")
    with pytest.raises(RefusedError, match="although the rules did not"):
        world.load()
    changes = world.load(accept="a test")
    assert changes.changed == MANY + 2
    assert content(db) == before
    assert last_log(db) == ("completed", "a test")


def test_older_files_than_the_database_are_refused(world: World) -> None:
    world.load()
    world.listed_at = day(5, 30)
    with pytest.raises(RefusedError, match="newer than the match files"):
        world.load()


def test_a_failed_check_saves_nothing(
    world: World, db: psycopg.Connection, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    broken = tmp_path / "checks.sql"
    broken.write_text("select 'always wrong', 1")
    monkeypatch.setattr(writer, "CHECKS", broken)
    with pytest.raises(CheckFailedError, match="always wrong"):
        world.load()
    assert one(db, "select count(*) from matches") == (0,)
    assert last_log(db) == ("failed", "a check failed: always wrong: 1")


def test_an_empty_database_fills_from_the_hackathon_files_alone(
    world: World, db: psycopg.Connection
) -> None:
    alone = Folders.checked(world.folders().hackathon, world.folder / "nothing")
    assert update.load(world.url, alone).added == len(world.hackathon)
    assert one(db, "select count(*) from games where not has_timeline") == (0,)
    assert update.load(world.url, alone).added == 0


def test_the_hackathon_files_alone_never_remove_the_other_matches(world: World) -> None:
    world.load()
    alone = Folders.checked(world.folders().hackathon, world.folder / "nothing")
    with pytest.raises(RefusedError, match="newer than the match files"):
        update.load(world.url, alone)


def test_a_change_in_any_rule_file_is_a_new_version(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    rule = tmp_path / log.RULES[0] / "sources/hackathon.py"
    rule.parent.mkdir(parents=True)
    monkeypatch.setattr(log, "PACKAGE", tmp_path)
    monkeypatch.setattr(log, "RULES", log.RULES[:1])
    rule.write_text("one")
    before = log.code_version()
    rule.write_text("two")
    assert log.code_version() != before


def test_a_plan_writes_nothing(world: World, db: psycopg.Connection) -> None:
    assert update.plan(world.url, world.folders()).added == 6
    assert one(db, "select count(*) from matches") == (0,)
    assert one(db, "select count(*) from data_loading.load_logs") == (0,)


def test_two_updates_do_not_run_at_once(world: World, db: psycopg.Connection) -> None:
    db.execute("select pg_advisory_lock(%s)", (LOCK,))
    with pytest.raises(BusyError):
        world.load()


def test_an_update_that_was_killed_is_marked(world: World, db: psycopg.Connection) -> None:
    world.load()
    db.execute("insert into data_loading.load_logs (kind, code_version) values ('full', 'x')")
    world.load()
    status, message = one(
        db, "select status::text, message from data_loading.load_logs where code_version = 'x'"
    )
    assert status == "failed"
    assert "stopped half way" in message


def test_a_database_without_its_numbers_is_not_touched(
    world: World, db: psycopg.Connection
) -> None:
    world.load()
    db.execute("delete from data_loading.grid_ids")
    with pytest.raises(EmptyDatabaseError):
        world.load()


def test_a_new_league_is_told(world: World, db: psycopg.Connection) -> None:
    world.open_access.append(
        FakeMatch("o9", BLUE, RED, day(4, 20), event="Moon League - Stage 1 2026")
    )
    world.load()
    assert "NEW LEAGUE: Moon League" in last_log(db)[1]
    assert one(
        db,
        "select tier from tournaments t join leagues l on l.id = league_id "
        "where l.name = 'Moon League'",
    ) == (None,)


def test_an_older_match_gets_the_patch_of_the_one_before(
    world: World, db: psycopg.Connection
) -> None:
    world.open_access[0] = replace(world.open_access[0], patch=None)
    world.load()
    assert one(db, "select count(*) from games where patch_id is null") == (0,)


def test_a_match_on_an_unknown_map_is_left_out_and_told(
    world: World, db: psycopg.Connection
) -> None:
    world.open_access.append(FakeMatch("o9", BLUE, RED, day(4, 20), map="Moon"))
    world.load()
    assert "UNKNOWN MAP: moon" in last_log(db)[1]
    assert one(db, "select count(*) from matches where status = 'played'") == (4,)
