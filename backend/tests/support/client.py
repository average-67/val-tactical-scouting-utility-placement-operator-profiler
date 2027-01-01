from dataclasses import replace
from typing import TYPE_CHECKING, Any, cast

from fastapi.testclient import TestClient

from val_scout.api.app import create_app
from val_scout.core.settings import Settings

if TYPE_CHECKING:
    from fastapi import FastAPI

    from val_scout.services.live.dataset import LiveData


def client_of(url: str, **changes: Any) -> TestClient:
    return TestClient(create_app(replace(Settings.from_env(), database_url=url, **changes)))


def live_of(client: TestClient) -> LiveData:
    return cast("FastAPI", client.app).state.live
