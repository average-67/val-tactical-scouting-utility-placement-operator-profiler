from typing import TYPE_CHECKING

import psycopg
import pytest

from vantage_database import migrate, throwaway

if TYPE_CHECKING:
    from collections.abc import Iterator


@pytest.fixture(scope="session")
def server() -> Iterator[str]:
    with throwaway.server() as url:
        yield url


@pytest.fixture
def empty(server: str) -> Iterator[str]:
    with throwaway.database(server) as url:
        yield url


@pytest.fixture
def db(empty: str) -> Iterator[psycopg.Connection]:
    migrate(empty)
    with psycopg.connect(empty) as connection:
        yield connection
