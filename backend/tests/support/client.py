# The app in process over an app database, with settings from the environment and `changes`.

from dataclasses import replace
from typing import TYPE_CHECKING

from fastapi.testclient import TestClient

from val_scout.api.app import create_app
from val_scout.core.settings import Settings

if TYPE_CHECKING:
    from pathlib import Path


def client_of(app_db: Path, **changes: object) -> TestClient:
    return TestClient(create_app(replace(Settings.from_env(), app_db=app_db, **changes)))
