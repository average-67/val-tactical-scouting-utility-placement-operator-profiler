from typing import TYPE_CHECKING

import psycopg
import pytest

from vantage_database import throwaway

if TYPE_CHECKING:
    from collections.abc import Iterator


@pytest.fixture(scope="session")
def server() -> Iterator[str]:
    with throwaway.server() as url:
        yield url


@pytest.fixture
def url(server: str) -> Iterator[str]:
    with throwaway.database(server) as url:
        yield url


@pytest.fixture
def db(url: str) -> Iterator[psycopg.Connection]:
    with psycopg.connect(url, autocommit=True) as connection:
        yield connection
