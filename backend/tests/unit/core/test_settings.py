from typing import TYPE_CHECKING

from val_scout.core import settings

if TYPE_CHECKING:
    import pytest


def test_the_database_address_comes_from_the_environment_and_has_a_local_default(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert settings.Settings.from_env().database_url == settings.DATABASE_URL
    monkeypatch.setenv("DATABASE_URL", "postgresql://db/vantage")
    assert settings.Settings.from_env().database_url == "postgresql://db/vantage"


def test_settings_read_the_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CLIENT_IP_HEADER", "X-Real-IP")
    monkeypatch.setenv("RATE_LIMIT", "7")
    monkeypatch.setenv("ASSETS_URL", "https://assets.example")
    s = settings.Settings.from_env()
    assert (s.rate_limit, s.assets_url) == (7, "https://assets.example")
    assert s.client_ip_header == "x-real-ip"
    monkeypatch.delenv("CLIENT_IP_HEADER")
    assert settings.Settings.from_env().client_ip_header is None
