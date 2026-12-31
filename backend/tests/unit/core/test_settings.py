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


def test_settings_read_the_prefixed_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_PASSWORD", "pw")
    monkeypatch.setenv("CLIENT_IP_HEADER", "X-Real-IP")
    monkeypatch.setenv("CORS_ORIGINS", "https://a.example, https://b.example")
    monkeypatch.setenv("RATE_LIMIT", "7")
    monkeypatch.setenv("LOGOS_URL", "https://logos.example")
    s = settings.Settings.from_env()
    assert (s.password, s.cors_origins, s.rate_limit, s.logos_url) == (
        "pw",
        ("https://a.example", "https://b.example"),
        7,
        "https://logos.example",
    )
    assert s.client_ip_header == "x-real-ip"
    monkeypatch.delenv("CLIENT_IP_HEADER")
    assert settings.Settings.from_env().client_ip_header is None
