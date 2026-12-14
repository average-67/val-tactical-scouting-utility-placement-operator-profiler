import ast
from pathlib import Path

import pytest

import val_scout
from val_scout.api.routes import routers
from val_scout.dao.answers import AnswerKey
from val_scout.export import answer_rows, layout
from val_scout.export.leak import answers as leak
from val_scout.schemas.enums import OPERATOR_FEATURES, TIMING_FEATURES, Feature

SRC = Path(val_scout.__file__).parent

# the route (operationId) that serves each stored feature; a weapon variant goes with its base
ROUTE_OF = {
    Feature.players: "players",
    Feature.habits: "habits",
    Feature.veto: "veto",
    Feature.overview: "overview",
    Feature.operator: "operator",
    Feature.operator_timing: "maps_operator",
    Feature.maps_utility: "maps_utility",
    Feature.spots: "spots",
    Feature.site_read: "maps_site_read",
    Feature.matchup: "matchup",
    Feature.counters: "counters",
    Feature.reference: "reference",
    Feature.filters: "filter_values",
}


def base(feature: Feature) -> Feature:
    if feature in OPERATOR_FEATURES:
        return Feature.operator
    return Feature.operator_timing if feature in TIMING_FEATURES else feature


READ_CALLS = {"read", "get", "fetch", "key", "of", "of_team", "page", "snapshot", "weapon_feature"}


def features_in(node: ast.AST) -> set[Feature]:
    return {
        feature
        for n in ast.walk(node)
        if isinstance(n, ast.Attribute)
        and isinstance(n.value, ast.Name)
        and n.value.id == "Feature"
        and (feature := getattr(Feature, n.attr, None)) is not None
    }


# the features passed to an answer read, or listed in a page's READS
def read_features() -> set[Feature]:
    found: set[Feature] = set()
    for path in SRC.glob("**/*.py"):
        if "export" in path.parts or path.name == "enums.py":
            continue
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.Call):
                f = node.func
                name = f.attr if isinstance(f, ast.Attribute) else getattr(f, "id", "")
                if name in READ_CALLS:
                    for arg in node.args:
                        found |= features_in(arg)
            elif isinstance(node, ast.Assign) and any(
                getattr(t, "id", "") == "READS" for t in node.targets
            ):
                found |= features_in(node.value)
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


def opponent_by_map() -> set[Feature]:
    return {
        f for f, s in layout.LAYOUT.items() if ("team", "window", "opponent", "map") in s.shapes
    }


# the leak scan keeps its own copy of these facts (it never imports the writer's layout)
def test_the_scan_and_the_writer_agree_on_the_grain() -> None:
    assert opponent_by_map() == leak.OPPONENT_FEATURES
    mapped = {f for f, s in layout.LAYOUT.items() if ("team", "window", "map") in s.shapes}
    assert mapped >= leak.SLICED | {Feature.habits}


# the answers a listed opponent must have stored per map: the base features of those with an
# opponent slice per map (the weapon variants are left out)
def test_the_opponent_list_asks_for_the_base_features() -> None:
    assert set(answer_rows.SLICE_FEATURES) == {base(f) for f in opponent_by_map()}
