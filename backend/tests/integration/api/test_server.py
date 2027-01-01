from typing import TYPE_CHECKING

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
