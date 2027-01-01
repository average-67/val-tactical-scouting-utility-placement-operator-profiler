from pathlib import Path
from typing import TYPE_CHECKING

import pytest

from val_scout.dao.store import Store, connect
from vantage_database.throwaway import database, server

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator

    from support.world import Open, World

    type Save = Callable[[World], str]

TESTS = Path(__file__).parent
TIERS = ("unit", "integration")


@pytest.fixture(scope="session")
def postgres() -> Iterator[str]:
    with server() as url:
        yield url


@pytest.fixture(scope="module")
def save(postgres: str) -> Iterator[Save]:
    made = []

    def write(world: World) -> str:
        opened = database(postgres)
        url = opened.__enter__()
        made.append(opened)
        world.save(url)
        return url

    yield write
    for place in made:
        place.__exit__(None, None, None)


@pytest.fixture(scope="module")
def store(save: Save) -> Iterator[Open]:
    engines = []

    def open_(world: World, *, detail_only: bool = False) -> Store:
        opened = connect(save(world))
        engines.append(opened)
        return Store(opened, detail_only=detail_only)

    yield open_
    for engine in engines:
        engine.dispose()


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    for item in items:
        for tier in TIERS:
            if item.path.is_relative_to(TESTS / tier):
                item.add_marker(getattr(pytest.mark, tier))
