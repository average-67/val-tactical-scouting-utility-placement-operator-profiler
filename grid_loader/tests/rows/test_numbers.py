from datetime import UTC, datetime
from typing import TYPE_CHECKING

from grid_loader.read.models import Game, Player, Round, RoundTeam, Team
from grid_loader.rows.identity import (
    NOBODY,
    SeenTeam,
    real_names,
    same_players,
    seen_teams,
    split_academies,
    squads,
)
from grid_loader.rows.numbers import Numbers

if TYPE_CHECKING:
    from collections.abc import Mapping

EVENT = "VCT Americas - Stage 1 2026"
OLD_ID = "0" * 36


def _day(month: int) -> datetime:
    return datetime(2026, month, 1, tzinfo=UTC)


def _team(grid_id: str, name: str, first: int, last: int) -> SeenTeam:
    return SeenTeam(grid_id, name, _day(first), _day(last), is_tracked=False, is_women=False)


def _game(
    grid_id: str, team: str, *players: tuple[str, str], event: str = EVENT, month: int = 1
) -> Game:
    return Game(
        grid_id=grid_id,
        match=grid_id,
        number=1,
        event=event,
        stage=None,
        map="ascent",
        patch=None,
        started_at=_day(month),
        is_hackathon=False,
        teams=[Team("t", team, "attacker", is_winner=True, rounds_won=13)],
        players=[Player(pid, "t", name, "jett") for pid, name in players],
        rounds=[Round(1, {"t": RoundTeam("attacker", is_winner=True)}, [])],
    )


def test_a_known_thing_keeps_its_number_and_a_new_one_gets_the_next() -> None:
    numbers = Numbers([("team", "a", 1), ("team", "b", 2)])
    assert numbers.assign("team", {"a": "a", "b": "b", "c": "c"}) == {"a": 1, "b": 2, "c": 3}
    assert numbers.unsaved() == [("team", "c", 3)]


def test_two_ids_that_turn_out_to_be_one_share_the_smaller_number() -> None:
    numbers = Numbers([("team", "a", 1), ("team", "b", 2)])
    assert numbers.assign("team", {"a": "same", "b": "same"}) == {"a": 1, "b": 1}


def test_when_one_thing_falls_apart_the_smallest_id_keeps_the_number() -> None:
    numbers = Numbers([("team", "a", 1), ("team", "b", 1)])
    assert numbers.assign("team", {"a": "one", "b": "two"}) == {"a": 1, "b": 2}


def test_one_club_with_two_ids_one_after_the_other_is_one_team() -> None:
    teams = {t.grid_id: t for t in (_team("1", "Blue", 1, 3), _team("2", "Blue", 4, 6))}
    assert squads(teams) == {"1": "blue", "2": "blue"}


def test_two_squads_that_play_in_the_same_time_are_two_teams() -> None:
    teams = {t.grid_id: t for t in (_team("1", "Blue", 1, 5), _team("2", "Blue", 4, 6))}
    assert squads(teams) == {"1": "blue", "2": "blue 1"}


def test_two_ids_of_one_name_in_the_hackathon_are_one_team() -> None:
    teams = {t.grid_id: t for t in (_team("1", "Blue", 1, 5), _team("2", "Blue", 4, 6))}
    for team in teams.values():
        team.is_tracked = True
    assert squads(teams) == {"1": "blue", "2": "blue"}


def _same(*games: Game, teams: Mapping[str, str] | None = None) -> dict[str, str]:
    return same_players(list(games), teams or {"t": "blue"})


def test_a_player_with_two_ids_is_one_unless_both_played_one_game() -> None:
    apart = _game("g1", "Blue", ("1", "Ann")), _game("g2", "Blue", ("2", "ann"))
    assert _same(*apart) == {"1": "1", "2": "1"}
    together = _game("g3", "Blue", ("1", "Ann"), ("2", "Ann"))
    assert _same(*apart, together) == {"1": "1", "2": "2"}


def test_an_old_id_is_the_only_player_of_that_name_today() -> None:
    old, new = _game("g1", "Red", (OLD_ID, "Ann")), _game("g2", "Blue", ("2", "Ann"))
    old.players[0].team = "r"
    assert _same(old, new, teams={"r": "red", "t": "blue"}) == {OLD_ID: "2", "2": "2"}


def test_an_account_without_a_name_is_a_stand_in() -> None:
    game = _game("g", "Blue", ("1", "Player 4"), ("2", "FlyQuest"), (OLD_ID, "FQ Ann"))
    real_names([game], {"Blue": "Blue Esports"})
    assert [p.name for p in game.players] == [NOBODY, "FlyQuest", "Ann"]
    assert game.teams[0].name == "Blue Esports"


def test_a_club_and_its_women_are_two_teams() -> None:
    women = _game("g1", "Blue", event="Game Changers - Stage 1 2026")
    women.teams[0].grid_id = "w"
    teams = seen_teams([women, _game("g2", "Blue")])
    assert {t.grid_id: t.name for t in teams.values()} == {"w": "Blue GC", "t": "Blue"}


def test_an_academy_that_became_the_first_team_is_split_off() -> None:
    before = _game("g1", "Blue Academy", ("1", "Ann"))
    split_academies([before, _game("g2", "Blue", ("1", "Ann"), month=2)])
    assert before.teams[0].grid_id == before.players[0].team == "t-academy"
    assert list(before.rounds[0].teams) == ["t-academy"]


def test_an_academy_that_stayed_one_keeps_its_id_unless_it_was_split_before() -> None:
    game = _game("g1", "Blue Academy", ("1", "Ann"))
    split_academies([game])
    assert game.teams[0].grid_id == "t"
    split_academies([game], known={"t-academy"})
    assert game.teams[0].grid_id == "t-academy"
