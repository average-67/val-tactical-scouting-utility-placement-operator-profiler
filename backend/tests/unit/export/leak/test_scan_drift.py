# The scan reads stored JSON by key (export/leak/, export/privacy/relations.py) and swallows
# a missing key in `_relations`. A schema rename would switch a rule off without a failure, so
# every field the scan reads is pinned here to the model that stores it.

import types
from typing import Any, Union, get_args, get_origin

import pytest
from pydantic import BaseModel

from val_scout.core.evidence import Rate
from val_scout.core.floor import FORBIDDEN_COLUMNS
from val_scout.export.leak.answers import VETO_KEYS
from val_scout.export.leak.payload import FORBIDDEN_KEYS, payload
from val_scout.export.privacy.relations import ID_FIELDS, inside, one_game_left
from val_scout.export.privacy.settle import REQUEST_FIELDS
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.maps import MapLayer
from val_scout.schemas.matchup import CountersOut
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.players import PlayersOut
from val_scout.schemas.site_read import SiteReadOut
from val_scout.schemas.spots import SpotsOut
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
    OverviewOut: [
        "maps_played",
        "rounds",
        "maps.maps",
        "maps.rounds",
        "economy.won",
        "sides.rounds",
    ],
    OperatorOut: [
        "hold.attacker.n",
        "hold.defender.n",
        "by_buy",
        "by_map.hold",
        "won_with.n",
        "won_without",
        "by_agent.held",
        "by_agent.hold",
        "by_agent.by_buy",
        "by_player.held",
        "by_player.hold",
        "by_player.by_buy",
        "main_holder",
    ],
    VetoOut: [
        "maps.bans",
        "maps.first_bans",
        "maps.picks",
        "maps.decider",
        "usual.rate",
    ],
    HabitsOut: ["habits.key", "habits.side", "habits.rate", "habits.league", "habits.seen"],
    PlayersOut: ["players.name", "players.maps"],
    SpotsOut: ["spots.maps", "spots.players", "abilities.top_player"],
    CountersOut: ["counters.hit", "counters.clear_with.count"],
    MapLayer: ["rows", "grid", "columns"],
    Rate: ["x", "n", "unit", "hidden"],
}


@pytest.mark.parametrize(
    ("model", "path"), [(m, p) for m, paths in READ.items() for p in paths], ids=str
)
def test_a_field_the_scan_reads_exists_on_its_model(model: type[BaseModel], path: str) -> None:
    assert has_path(model, path), f"{model.__name__}.{path}"


def test_the_veto_keys_the_scan_allows_are_the_stored_veto_fields() -> None:
    assert set(VetoOut.model_fields) - REQUEST_FIELDS == VETO_KEYS


def test_the_id_fields_that_name_a_cell_are_fields_of_some_answer() -> None:
    answers = [OverviewOut, OperatorOut, VetoOut, HabitsOut, PlayersOut, SpotsOut, SiteReadOut]

    def names(model: type[BaseModel]) -> set[str]:
        return set(model.model_fields) | {
            n for f in model.model_fields.values() for m in _models(f.annotation) for n in names(m)
        }

    assert set(ID_FIELDS) <= set().union(*(names(m) for m in answers))


def test_a_habit_cell_is_found_by_its_key_and_side() -> None:
    assert {"key", "side"} <= set(Habit.model_fields)


def test_the_forbidden_keys_include_every_forbidden_column() -> None:
    assert FORBIDDEN_COLUMNS <= FORBIDDEN_KEYS


def rate(x: int, n: int, *, hidden: bool = False) -> dict[str, Any]:
    return {"x": x, "n": n, "unit": "maps", "hidden": hidden}


# one stored answer, shaped like an overview, with each fault planted at its own path
def planted() -> dict[str, Any]:
    return {
        "maps_played": 3,
        "rounds": 40,
        "maps": [
            {"map": "lotus", "maps": rate(2, 2), "rounds": rate(20, 40)},
            {"map": "ascent", "maps": rate(1, 1), "rounds": rate(5, 40)},
        ],
        "economy": [{"buy": "full", "won": rate(3, 8, hidden=True)}],
        "sides": [],
        "nested": {"round": 4, "list": [{"game_id": "a-game"}]},
    }


def test_a_planted_one_game_rate_is_reported() -> None:
    found = [f for f in payload("answers", "x", planted()) if f.rule == "one_game_group"]
    assert [f.where for f in found] == ["x.maps[1].maps"]


def test_a_planted_hidden_rate_with_counts_is_reported() -> None:
    found = [f for f in payload("answers", "x", planted()) if f.rule == "hidden_with_counts"]
    assert [f.where for f in found] == ["x.economy[0].won"]


def test_a_planted_forbidden_key_is_reported_at_its_parent() -> None:
    found = [f for f in payload("answers", "x", planted()) if f.rule == "forbidden_column"]
    assert {f.where for f in found} == {"x.nested", "x.nested.list[0]"}


def test_a_planted_one_game_remainder_is_found_inside_the_answer() -> None:
    # 3 maps played, 2 + 1 shown: one map left by subtraction
    body = planted()
    body["maps"][1]["maps"] = rate(0, 0)
    assert [r.name for r in inside("overview", body) if one_game_left(r)] == ["maps"]
