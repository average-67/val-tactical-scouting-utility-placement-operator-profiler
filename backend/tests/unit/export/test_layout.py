import ast
from pathlib import Path

import pytest

import val_scout
from val_scout.api.routes import routers
from val_scout.dao.answers import AnswerKey
from val_scout.export import layout
from val_scout.schemas.enums import OPERATOR_FEATURES, TIMING_FEATURES, Feature

SRC = Path(val_scout.__file__).parent

# the route (operationId) that serves each stored feature; a weapon variant goes with its base
ROUTE_OF = {
    Feature.players: "players",
    Feature.habits: "habits",
    Feature.veto: "veto",
    Feature.overview: "overview",
    Feature.operator: "operator",
    Feature.operator_timing: "operator_timing",
    Feature.maps_utility: "maps_utility",
    Feature.spots: "spots",
    Feature.matchup: "matchup",
    Feature.counters: "counters",
    Feature.reference: "reference",
    Feature.filters: "filter_values",
}


def base(feature: Feature) -> Feature:
    if feature in OPERATOR_FEATURES:
        return Feature.operator
    return Feature.operator_timing if feature in TIMING_FEATURES else feature


def read_features() -> set[Feature]:
    found: set[Feature] = set()
    for path in SRC.glob("**/*.py"):
        if "export" in path.parts or path.name == "enums.py":
            continue
        for node in ast.walk(ast.parse(path.read_text())):
            if (
                isinstance(node, ast.Attribute)
                and isinstance(node.value, ast.Name)
                and node.value.id == "Feature"
            ):
                found.add(Feature[node.attr])
    return found


def test_every_feature_has_a_layout_entry() -> None:
    assert set(layout.LAYOUT) == set(Feature)


def test_every_feature_is_read_by_an_answer_read() -> None:
    assert {base(f) for f in Feature} - read_features() == set()


def test_every_feature_is_served_by_a_route() -> None:
    assert {base(f) for f in Feature} == set(ROUTE_OF)
    served = {getattr(r, "name", None) for r in routes()}
    assert set(ROUTE_OF.values()) <= served


def routes() -> list:
    return [r for api in routers() for r in api.routes]


def test_a_row_outside_its_layout_is_refused() -> None:
    layout.check([{"feature": "veto", "team": "a", "window": "all"}])
    with pytest.raises(ValueError, match="veto is not stored at"):
        layout.check([{"feature": "veto", "team": "a", "window": "all", "map": "haven"}])


def test_an_opponent_slice_settles_in_its_own_window() -> None:
    key = AnswerKey.of("spots", team="a", window="all", opponent="b", map="haven")
    assert key.slice_window == "all>b"
    assert AnswerKey.of("spots", team="a", window="all").slice_window == "all"
