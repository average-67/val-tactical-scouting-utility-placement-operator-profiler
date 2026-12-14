from val_scout.api.responses import GATES, problem
from val_scout.schemas.enums import ErrorCode


def test_error_examples_show_the_params_a_code_carries() -> None:
    shown = problem(404, "x", ErrorCode.team_not_found, ErrorCode.not_found)[404]["content"]
    examples = shown["application/json"]["examples"]
    assert examples["team_not_found"]["value"]["params"] == {"team": "team-slug"}
    assert examples["not_found"]["value"]["params"] == {}


def test_the_gates_are_401_and_429() -> None:
    assert set(GATES) == {401, 429}
