from pathlib import Path

import pytest

import val_scout
from support.catalog import GAMES, catalog_of
from val_scout.api.policy import RequestPolicy
from val_scout.core.errors import InvalidInput, NotFound
from val_scout.core.settings import Settings
from val_scout.schemas.enums import ErrorCode, OpponentReason


@pytest.fixture(scope="module")
def policy(tmp_path_factory: pytest.TempPathFactory) -> RequestPolicy:
    return RequestPolicy(catalog_of(tmp_path_factory.mktemp("catalog") / "app.duckdb"))


def test_default_window_is_all_games_in_scope(policy: RequestPolicy) -> None:
    assert policy.filters("alpha", None, None).window == "all"
    assert policy.filters("gamma", None, None).window == "all"


def test_patch_driven_default_is_the_meta_window(tmp_path: Path) -> None:
    games = GAMES | {"alpha": GAMES["alpha"] | {"patches-12.07-12.09": 5}}
    meta = RequestPolicy(catalog_of(tmp_path / "app.duckdb", games))
    assert meta.filters("alpha", None, None, meta=True).window == "patches-12.07-12.09"
    assert meta.filters("alpha", None, None).window == "all"
    assert meta.filters("alpha", None, "beta", meta=True).window == "2026"
    assert meta.filters("gamma", None, None, meta=True).window == "2024"


def test_a_meta_window_without_round_detail_is_not_the_default(tmp_path: Path) -> None:
    games = GAMES | {"alpha": GAMES["alpha"] | {"patches-12.07-12.09": 5}}
    meta = {"alpha": {"value": "patches-12.07-12.09", "played": 5, "detail": 0}}
    policy = RequestPolicy(catalog_of(tmp_path / "app.duckdb", games, meta=meta))
    assert policy.filters("alpha", None, None, meta=True).window == "all"
    assert policy.filters("alpha", "patches-12.07-12.09", None, meta=True).window == (
        "patches-12.07-12.09"
    )


def test_meta_default_requires_opponent_round_detail(tmp_path: Path) -> None:
    window = "patches-12.07-12.09"
    games = GAMES | {
        "alpha": GAMES["alpha"] | {window: 5},
        "beta": GAMES["beta"] | {window: 5},
    }
    meta = {"alpha": {"value": window, "played": 5, "detail": 5}}
    without_detail = RequestPolicy(
        catalog_of(
            tmp_path / "without-detail.duckdb",
            games,
            meta=meta,
            detail={"beta": {window: 0}},
        )
    )
    with_detail = RequestPolicy(
        catalog_of(
            tmp_path / "with-detail.duckdb",
            games,
            meta=meta,
            detail={"beta": {window: 5}},
        )
    )
    without_detail_field = RequestPolicy(
        catalog_of(tmp_path / "legacy.duckdb", games, meta=meta, detail={"beta": {}})
    )

    assert without_detail.filters("alpha", None, "beta", meta=True).window == "2026"
    assert with_detail.filters("alpha", None, "beta", meta=True).window == window
    assert without_detail_field.filters("alpha", None, "beta", meta=True).window == window


def test_window_given_is_kept_with_the_map(policy: RequestPolicy) -> None:
    f = policy.filters("alpha", "2026", "beta", "lotus")
    assert (f.team, f.window, f.opponent, f.map) == ("alpha", "2026", "beta", "lotus")


def test_unknown_team(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("zzz", None, None)
    assert e.value.code == ErrorCode.team_not_found


def test_unknown_opponent(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("alpha", None, "zzz")
    assert (e.value.code, e.value.params) == (ErrorCode.team_not_found, {"team": "zzz"})


def test_unknown_window(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("alpha", "nope", None)
    assert e.value.code == ErrorCode.window_not_found


def test_no_games_in_window(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("beta", "2025", None)
    assert e.value.code == ErrorCode.window_not_found  # a window the team has no row for


def test_zero_games_in_a_listed_window(tmp_path: Path) -> None:
    empty = catalog_of(tmp_path / "app.duckdb", {"alpha": {"all": 0, "2026": 0}})
    with pytest.raises(NotFound) as e:
        RequestPolicy(empty).filters("alpha", "2026", None)
    assert e.value.code == ErrorCode.no_games_in_window


def test_opponent_is_team(policy: RequestPolicy) -> None:
    with pytest.raises(InvalidInput) as e:
        policy.filters("alpha", None, "alpha")
    assert e.value.code == ErrorCode.same_team
    assert e.value.params["team"] == "alpha"


def test_opponent_outside_the_window(policy: RequestPolicy) -> None:
    with pytest.raises(InvalidInput) as e:
        policy.filters("alpha", "2025", "beta")
    assert e.value.code == ErrorCode.invalid_opponent
    assert e.value.params["reason"] == OpponentReason.no_games_in_window


def test_matchup_has_a_string_opponent(policy: RequestPolicy) -> None:
    assert policy.matchup("alpha", "beta").opponent == "beta"


def test_settings_only_place_reading_env() -> None:
    src = Path(val_scout.__file__).parent
    hits = [
        p
        for p in src.rglob("*.py")
        if ("os.environ" in p.read_text() or "os.getenv" in p.read_text())
        and p.name != "settings.py"
    ]
    assert hits == []


def test_settings_read_the_prefixed_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("VAL_SCOUT_PASSWORD", "pw")
    monkeypatch.setenv("VAL_SCOUT_CORS_ORIGINS", "https://a.example, https://b.example")
    monkeypatch.setenv("VAL_SCOUT_RATE_LIMIT", "7")
    s = Settings.from_env()
    assert (s.password, s.cors_origins, s.rate_limit) == (
        "pw",
        ("https://a.example", "https://b.example"),
        7,
    )
    monkeypatch.setenv("VAL_SCOUT_CLIENT_IP_HEADER", "X-Real-IP")
    assert Settings.from_env().client_ip_header == "x-real-ip"
    monkeypatch.delenv("VAL_SCOUT_CLIENT_IP_HEADER")
    assert Settings.from_env().client_ip_header is None
