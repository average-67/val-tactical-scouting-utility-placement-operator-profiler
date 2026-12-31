from datetime import UTC, datetime

from val_scout.core.numbers.evidence import Share
from val_scout.evaluate.players.holder import Game, holdout


def _at(day: int) -> datetime:
    return datetime(2025, 1, day, tzinfo=UTC)


def _game(number: int, event: str, day: int, team: str, holds: dict[str, int]) -> Game:
    players = {i: (f"agent_{p}", 20, h) for i, (p, h) in enumerate(holds.items())}
    agents = {f"agent_{p}": (20, h) for p, h in holds.items()}
    return Game(number, ord(event), event, _at(day), team, "bind", agents, players)


def test_the_player_whose_agent_the_league_holds_it_on_is_named() -> None:
    games = [
        _game(10 * t + i, "a", 1 + i, f"t{t}", {"x": 15, "y": 0, "z": 0})
        for t in range(3)
        for i in range(3)
    ] + [_game(200 + t, "b", 20, f"t{t}", {"x": 15, "y": 0, "z": 0}) for t in range(3)]
    note = holdout(games)
    assert note.hit is not None
    assert (note.hit.count, note.hit.total) == (3, 3)
    assert note.value is not None
    assert note.value == 0


def test_a_team_that_changed_its_holder_is_named_by_the_agent_not_the_earlier_holder() -> None:
    older = [
        _game(10 * t + i, "a", 1 + i, f"t{t}", {"x": 0, "y": 3}) for t in range(4) for i in range(3)
    ]
    league = [_game(100 + i, "a", 5 + i, f"u{i}", {"x": 15, "y": 0}) for i in range(12)]
    later = [_game(200 + t, "b", 30, f"t{t}", {"x": 15, "y": 0}) for t in range(4)]
    note = holdout([*older, *league, *later])
    assert note.hit is not None
    assert note.hit.total == 4
    assert note.value is not None
    assert note.value > 0


def test_a_map_the_team_never_held_the_weapon_on_is_not_scored() -> None:
    games = [
        _game(1, "a", 1, "t", {"x": 5, "y": 0}),
        _game(2, "b", 9, "t", {"x": 0, "y": 0}),
    ]
    assert holdout(games).hit is None


def test_at_agent_select_the_five_of_the_map_are_known() -> None:
    older = [_game(i, "a", 1 + i, "t", {"x": 15, "y": 0}) for i in range(3)]
    league = [_game(100 + i, "a", 5 + i, f"u{i}", {"x": 15, "z": 0}) for i in range(3)]
    swapped = Game(
        200,
        ord("b"),
        "b",
        _at(30),
        "t",
        "bind",
        {"agent_x": (20, 15), "agent_y": (20, 0)},
        {0: ("agent_y", 20, 0), 1: ("agent_x", 20, 15)},
    )
    games = [*older, *league, swapped]
    known, last = holdout(games, at_select=True), holdout(games)
    assert (known.hit, known.league) == (Share(count=1, total=1), Share(count=0, total=1))
    assert last.hit == Share(count=0, total=1)
