from typing import TYPE_CHECKING

import psycopg
import pytest

from vantage_database import CHECKS, throwaway
from world import World

if TYPE_CHECKING:
    from collections.abc import Iterator

MIXED_PAIRS = """insert into assist_pairs
  select a.game_id, a.player_id, b.player_id, 1 from player_games a
  join player_games b on b.game_id = a.game_id and b.team_id <> a.team_id"""
BREAKS = {
    "games without exactly two teams": "delete from team_games where is_winner",
    "games without a winner": "update team_games set is_winner = false",
    "hackathon games without ten players": "delete from player_games where kills > 0",
    "teams of a game that are not in its match": "update matches set team_1_id = -1",
    "matches with a gap in game numbers": "update games set game_number = 7 where game_number = 1",
    "matches whose status does not fit their games": "delete from games",
    "scores that differ from the games won": (
        "update matches set team_1_score = 9 where status = 'played'"
    ),
    "killers or victims in the wrong team": "update events.kills set killer_team_id = -1",
    "movement in the wrong team": "update events.movement set team_id = -1",
    "hackathon games without movement of ten players": "delete from events.movement",
    "pairs of players in two teams": MIXED_PAIRS,
    "winners with fewer rounds than the loser, more than 1 in 1000 games "
    "(GRID counts some overtimes wrong)": ("update team_games set rounds_won = 0 where is_winner"),
    "rounds without exactly two teams": "delete from team_rounds where is_winner",
    "games where rounds won differ from the score by more than 3": (
        "update team_games set rounds_won = 99"
    ),
    "games with more than one missing round": (
        "update rounds set round_number = 99 where round_number = 1"
    ),
    "player rounds in the wrong team": "update player_rounds set team_id = -1",
    "kills that differ from the kill list": "update player_rounds set kills = 9",
    "open access games with numbers they cannot have": "update player_rounds set loadout_value = 1",
    "places far off the minimap": "update events.kills set victim_x = 9, victim_y = 9",
    "player totals that differ from the sum of the rounds (games with every round)": (
        "update player_games set kills = 99"
    ),
    "assists that differ from the pairs": "update player_games set assists = 99",
    "players without their agent, from 2024 on": "update player_games set agent_id = null",
    "players without their totals, from 2023 on": "update player_games set kills = null",
    "deaths that are in no list, more than 1 in 10000": "update player_games set deaths = 99",
    "kills by weapon that are more than the kills": "update player_round_weapons set kills = 99",
}
VIEWS = """select format('%I.%I', schemaname, viewname) from pg_views
  where schemaname in ('public', 'api') order by 1"""


@pytest.fixture(scope="module")
def loaded(server: str, tmp_path_factory: pytest.TempPathFactory) -> Iterator[psycopg.Connection]:
    with throwaway.database(server) as url:
        World(tmp_path_factory.mktemp("world"), url).load()
        with psycopg.connect(url) as connection:
            yield connection


def _wrong(db: psycopg.Connection) -> set[str]:
    return {name for name, wrong in db.execute(CHECKS.read_bytes()).fetchall() if wrong}


def test_every_check_has_a_break(loaded: psycopg.Connection) -> None:
    assert {name for name, _ in loaded.execute(CHECKS.read_bytes()).fetchall()} == set(BREAKS)


@pytest.mark.parametrize("check", BREAKS)
def test_a_check_finds_what_it_is_for(loaded: psycopg.Connection, check: str) -> None:
    assert _wrong(loaded) == set()
    with loaded.transaction(force_rollback=True):
        loaded.execute("set local session_replication_role = replica")
        assert loaded.execute(BREAKS[check].encode()).rowcount > 0
        assert check in _wrong(loaded)


def test_every_view_answers_over_loaded_matches(loaded: psycopg.Connection) -> None:
    views = [name for (name,) in loaded.execute(VIEWS).fetchall()]
    assert views
    for view in views:
        loaded.execute(f"select * from {view}".encode()).fetchall()
