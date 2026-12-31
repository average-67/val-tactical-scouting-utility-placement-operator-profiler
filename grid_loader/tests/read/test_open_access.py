from typing import TYPE_CHECKING

import pytest

from fake_files import FakeMatch, FakeTeam, day
from grid_loader.read.sources import open_access
from grid_loader.read.sources.open_access import _win_type

if TYPE_CHECKING:
    from fake_files import Json
    from grid_loader.read.models import State

MATCH = FakeMatch("m1", FakeTeam("10", "Blue"), FakeTeam("20", "Red"), day(3, 1))


def _read(sent: Json) -> State:
    listed = open_access.listing(MATCH.listed())
    assert listed is not None
    found = open_access.state("m1", listed, {"data": {"seriesState": sent}})
    assert found is not None
    return found


def test_a_state_gives_its_games_rounds_and_vetoes() -> None:
    found = _read(MATCH.state())
    assert [g.map for g in found.games] == ["ascent", "bind"]
    assert [r.number for r in found.games[0].rounds] == [1, 2, 3]
    assert [(v.action, v.team) for v in found.vetoes] == [
        ("pick", "10"),
        ("pick", "20"),
        ("decider", None),
    ]


def test_a_match_that_is_not_finished_or_wrong_gives_no_games() -> None:
    assert _read(MATCH.state() | {"finished": False}).games == []
    assert _read(MATCH.state() | {"valid": False}).games == []


def test_the_five_with_an_agent_played() -> None:
    sent = MATCH.state()
    players = sent["games"][0]["teams"][0]["players"]
    players[0]["participationStatus"] = "inactive"
    players.append({"id": "10-9", "name": "Bench", "participationStatus": "active"})
    game = _read(sent).games[0]
    assert [p.grid_id for p in game.players if p.team == "10"] == [f"10-{i}" for i in range(5)]


def test_a_player_whose_agent_grid_does_not_know_keeps_the_numbers() -> None:
    sent = MATCH.state()
    sent["games"][0]["teams"][0]["players"][1]["character"]["name"] = "UNKNOWN"
    game = _read(sent).games[0]
    killer = next(p for p in game.players if p.grid_id == "10-1")
    assert (killer.agent, killer.numbers["kills"]) == (None, 2)
    assert game.assists["10-1", "10-2"] == 2


@pytest.mark.parametrize(
    ("won_with", "lost_with", "side", "deaths", "expected"),
    [
        (["plantBomb", "explodeBomb"], [], "attacker", 2, "explosion"),
        (["defuseBomb"], ["plantBomb"], "defender", 5, "defuse"),
        ([], [], "attacker", 5, "elimination"),
        ([], [], "defender", 3, "time"),
        ([], ["plantBomb"], "defender", 3, None),
    ],
)
def test_how_a_round_was_won(
    won_with: list[str], lost_with: list[str], side: str, deaths: int, expected: str | None
) -> None:
    winner = {"side": side, "objectives": [{"type": name} for name in won_with]}
    loser = {"deaths": deaths, "objectives": [{"type": name} for name in lost_with]}
    assert _win_type(winner, loser) == expected
