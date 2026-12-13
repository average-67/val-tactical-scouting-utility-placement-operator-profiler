import pytest

from support.catalog import catalog_of
from val_scout.api.deps import matchup_filters, place_filters
from val_scout.api.policy import RequestPolicy
from val_scout.api.responses import problem
from val_scout.core.errors import ApiError
from val_scout.schemas.enums import ErrorCode


@pytest.fixture(scope="module")
def policy(tmp_path_factory: pytest.TempPathFactory) -> RequestPolicy:
    return RequestPolicy(catalog_of(tmp_path_factory.mktemp("catalog") / "app.duckdb"))


def test_a_map_view_needs_a_map(policy: RequestPolicy) -> None:
    with pytest.raises(ApiError) as refused:
        place_filters(policy.filters("alpha", None, None))
    assert (refused.value.status, refused.value.code) == (422, "map_required")


# the opponent is required by the route; here it is checked: known, not the team, in the window
def test_the_matchup_opponent_shares_the_window(policy: RequestPolicy) -> None:
    assert matchup_filters("alpha", "beta", policy).window == "2026"
    for opponent, window, code in (
        ("alpha", None, "invalid_opponent"),
        ("nope", None, "team_not_found"),
        ("beta", "2025", "invalid_opponent"),
        ("gamma", None, "invalid_opponent"),
    ):
        with pytest.raises(ApiError) as refused:
            matchup_filters("alpha", opponent, policy, window)
        assert refused.value.code == code, opponent


def test_error_examples_show_the_params_a_code_carries() -> None:
    shown = problem(404, "x", ErrorCode.team_not_found, ErrorCode.map_required)[404]["content"]
    examples = shown["application/json"]["examples"]
    assert examples["team_not_found"]["value"]["params"] == {"team": "team-slug"}
    assert examples["map_required"]["value"]["params"] == {}
