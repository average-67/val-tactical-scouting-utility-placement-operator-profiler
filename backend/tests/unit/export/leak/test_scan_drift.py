# The scan reads stored JSON by key (export/leak/). A schema rename would switch a rule off
# without a failure, so every field the scan reads is pinned here to the model that stores it.

import types
from typing import Any, Union, get_args, get_origin

import pytest
from pydantic import BaseModel

from val_scout.core.floor import FORBIDDEN_COLUMNS
from val_scout.export.leak.answers import VETO_KEYS
from val_scout.export.leak.payload import FORBIDDEN_KEYS, payload
from val_scout.export.passes import REQUEST_FIELDS
from val_scout.schemas.maps import MapLayer
from val_scout.schemas.matchup import CountersOut
from val_scout.schemas.spots import Aim, Spot, Wall
from val_scout.schemas.veto import VetoOut


def _models(annotation: Any) -> list[type[BaseModel]]:
    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        return [annotation]
    if get_origin(annotation) in (Union, types.UnionType, list, dict):
        return [m for arg in get_args(annotation) for m in _models(arg)]
    return []


def has_path(model: type[BaseModel], path: str) -> bool:
    head, _, rest = path.partition(".")
    if head not in model.model_fields:
        return False
    if not rest:
        return True
    return any(has_path(m, rest) for m in _models(model.model_fields[head].annotation))


# hand-kept: the paths the scan reads
# model -> the dotted fields the scan indexes (lists and dicts are stepped through)
READ: dict[type[BaseModel], list[str]] = {
    VetoOut: [
        "maps.bans",
        "maps.first_bans",
        "maps.picks",
        "maps.decider",
        "usual.rate",
    ],
    CountersOut: ["counters.hit", "counters.clear_with.count", "counters.spot_cell"],
    MapLayer: ["rows", "grid", "columns", "u", "v"],
    Spot: ["cell"],
    Aim: ["to_cell"],
    Wall: ["from_cell", "end_cell", "evidence"],
}


@pytest.mark.parametrize(
    ("model", "path"), [(m, p) for m, paths in READ.items() for p in paths], ids=str
)
def test_a_field_the_scan_reads_exists_on_its_model(model: type[BaseModel], path: str) -> None:
    assert has_path(model, path), f"{model.__name__}.{path}"


def test_the_veto_keys_the_scan_allows_are_the_stored_veto_fields() -> None:
    assert set(VetoOut.model_fields) - REQUEST_FIELDS == VETO_KEYS


def test_the_forbidden_keys_include_every_forbidden_column() -> None:
    assert FORBIDDEN_COLUMNS <= FORBIDDEN_KEYS


def planted() -> dict[str, Any]:
    return {"maps_played": 3, "nested": {"round": 4, "list": [{"game_id": "a-game"}]}}


def test_a_planted_forbidden_key_is_reported_at_its_parent() -> None:
    found = [f for f in payload("answers", "x", planted()) if f.rule == "forbidden_column"]
    assert {f.where for f in found} == {"x.nested", "x.nested.list[0]"}
