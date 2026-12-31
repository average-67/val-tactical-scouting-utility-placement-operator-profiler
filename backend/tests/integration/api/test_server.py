from typing import TYPE_CHECKING

import httpx2 as httpx
import pytest

from support.server import answers, server
from support.world import evaluation_of, three_team_league

if TYPE_CHECKING:
    from conftest import Save


@pytest.fixture(scope="module")
def url(save: Save) -> str:
    world = three_team_league()
    world.evaluation = evaluation_of()
    return save(world)


def test_the_real_server_gives_the_same_answers_after_every_start(url: str) -> None:
    runs = []
    for seed in ("1", "2"):
        with server(url, seed) as base:
            runs.append(answers(base))
    assert runs[0] == runs[1]


def test_the_password_guards_every_path_of_the_real_server(url: str) -> None:
    with server(url, "0", password="sky") as base:  # noqa: S106
        for path in ("/api/teams", "/api/openapi.json", "/api/docs"):
            assert httpx.get(base + path).status_code == 401
        assert httpx.get(base + "/api/teams", auth=("coach", "sky")).status_code == 200
