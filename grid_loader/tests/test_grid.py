import io
import json
import urllib.error
from datetime import timedelta
from email.message import Message
from http.client import IncompleteRead, RemoteDisconnected
from typing import TYPE_CHECKING

import pytest

from fake_files import FakeMatch, FakeTeam, day
from fake_grid import SCHEMA, FakeGrid
from grid_loader.grid import client as client_module
from grid_loader.grid import listing, states
from grid_loader.grid.client import CENTRAL, KEY, LONGEST_WAIT, STATE, Client, GridError
from grid_loader.grid.listing import Lister, Since
from grid_loader.grid.schema import Schema, allowed
from grid_loader.grid.states import SAME_MATCH_GAP, States

if TYPE_CHECKING:
    from collections.abc import Callable

    from fake_files import Json

BLUE, RED = FakeTeam("10", "Blue"), FakeTeam("20", "Red")


@pytest.fixture(autouse=True)
def waits(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    found: list[float] = []
    monkeypatch.setattr("time.sleep", found.append)
    return found


@pytest.fixture
def answers(monkeypatch: pytest.MonkeyPatch) -> Callable[..., None]:
    def give(*replies: Json | int | Exception) -> None:
        left = iter(replies)

        def urlopen(*_: object, **__: object) -> io.BytesIO:
            reply = next(left)
            if isinstance(reply, int):
                raise urllib.error.HTTPError("", reply, "", Message(), None)
            if isinstance(reply, Exception):
                raise reply
            return io.BytesIO(json.dumps(reply).encode())

        monkeypatch.setattr(client_module.urllib.request, "urlopen", urlopen)

    return give


def _matches(count: int) -> list[FakeMatch]:
    return [FakeMatch(f"m{i:03}", BLUE, RED, day(1, 1) + timedelta(hours=i)) for i in range(count)]


def test_the_key_comes_from_the_environment_and_stays_out_of_the_repr(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv(KEY, raising=False)
    with pytest.raises(GridError, match=KEY):
        Client.from_env()
    monkeypatch.setenv(KEY, "secret")
    assert "secret" not in repr(Client.from_env())


def test_a_rate_limit_and_a_busy_server_are_waited_for(
    answers: Callable[..., None], waits: list[float]
) -> None:
    answers({"errors": [{"message": "Rate limit exceeded"}]}, 503, {"data": {"titles": []}})
    assert Client("k").ask(CENTRAL, "query") == {"data": {"titles": []}}
    assert LONGEST_WAIT in waits


def test_a_dropped_connection_is_tried_again(answers: Callable[..., None]) -> None:
    answers(
        ConnectionResetError(),
        IncompleteRead(b""),
        RemoteDisconnected("closed"),
        {"data": {"a": []}},
    )
    assert Client("k").ask(CENTRAL, "query") == {"data": {"a": []}}


def test_a_closed_door_is_told_apart_from_a_wrong_question(answers: Callable[..., None]) -> None:
    answers(403)
    with pytest.raises(GridError) as denied:
        Client("k").ask(CENTRAL, "query")
    assert denied.value.is_denied
    answers({"errors": [{"message": "unknown field"}], "data": None})
    with pytest.raises(GridError) as rejected:
        Client("k").ask(CENTRAL, "query")
    assert rejected.value.is_rejected
    assert not rejected.value.is_denied


def test_every_page_is_read_and_a_closed_match_left_out() -> None:
    grid = FakeGrid(matches=_matches(120), closed=frozenset({"m077"}))
    since = Since("startTimeScheduled", day(1, 1))
    found = [node["id"] for node in Lister(grid, listing.title_id(grid)).matches(["10"], since)]
    assert found == [m.grid_id for m in grid.matches if m.grid_id != "m077"]


def test_only_our_game_is_asked_for_and_nothing_that_needs_an_argument() -> None:
    fields = Schema.of(SCHEMA).selection("SeriesState", depth=3)
    assert "... on GameValorant { id spike }" in fields
    assert "GameLol" not in fields
    assert "byName" not in fields


def test_a_closed_field_is_left_out_with_all_below_it() -> None:
    refused = []

    class NoGames(FakeGrid):
        def ask(self, url: str, query: str) -> Json:
            if "games" in query:
                refused.append(query)
                raise GridError("not in this version", is_rejected=True)
            return super().ask(url, query)

    schema = Schema.of(SCHEMA)
    grid = NoGames(matches=_matches(1))
    asked = 'query {{ seriesState(id: "m000") {{ {} }} }}'.format
    assert allowed(grid, STATE, asked, schema, "SeriesState", 8) == "id finished"
    assert len(refused) == 3


def test_a_match_of_another_version_gets_its_own_fields_and_they_are_remembered() -> None:
    class TwoVersions(FakeGrid):
        def ask(self, url: str, query: str) -> Json:
            if '"m000"' in query and "{ version }" in query:
                return {"data": {"seriesState": {"version": "1.9"}}}
            if '"m000"' in query and "finished" in query:
                raise GridError("not in this version", is_rejected=True)
            return super().ask(url, query)

    grid, fields = TwoVersions(matches=_matches(3)), {}
    found = States(grid, fields, ["m000", "m001", "m002"])
    assert found.read("m000")["data"]["seriesState"]["id"] == "m000"
    assert found.read("m001")["data"]["seriesState"]["id"] == "m001"
    assert sorted(name.split(".")[0] for name in fields) == ["state-v1", "state-v3"]


def test_a_match_without_a_state_says_so() -> None:
    grid = FakeGrid(matches=_matches(1))
    with pytest.raises(GridError, match="no state"):
        States(grid, {}, ["m000"])._fields_of("nobody")


def test_questions_about_one_match_keep_their_distance(waits: list[float]) -> None:
    probes = states._in_turn(["a"])
    assert [next(probes), next(probes)] == ["a", "a"]
    assert waits[-1] > SAME_MATCH_GAP - 1
