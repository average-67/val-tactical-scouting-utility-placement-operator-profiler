from typing import TYPE_CHECKING

from support.client import client_of
from support.urls import FEATURE_URLS, URLS

if TYPE_CHECKING:
    from pathlib import Path


def test_each_endpoint_repeats(app_db: Path) -> None:
    client = client_of(app_db)
    for url in URLS + FEATURE_URLS:
        first, second = client.get(url), client.get(url)
        assert first.status_code == 200, url
        assert first.json() == second.json(), url
