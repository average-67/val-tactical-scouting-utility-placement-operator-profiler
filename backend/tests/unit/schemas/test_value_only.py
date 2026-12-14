from typing import get_args

from pydantic import BaseModel

from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.maps import MapLayer
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.operator_timing import OperatorTimingOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.players import PlayersOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut

PROSE = {"text", "label", "word", "note", "why", "definition", "verdict_text"}
# what names one game, a date or a GRID ID
PER_GAME = {"game_id", "series_id", "started_at", "date", "player_id", "team_id", "form"}
# a raw position or moment: the map views carry cells and medians only
RAW = {"y", "t", "round", "gap"}  # x is also a Rate count; `evidence` is the marker
FEATURES = (PlayersOut, VetoOut, HabitsOut, OverviewOut, OperatorOut, OperatorTimingOut)


def walk_field_names(model: type[BaseModel], seen: set[type] | None = None) -> set[str]:
    seen = seen if seen is not None else set()
    if model in seen:
        return set()
    seen.add(model)
    names = set(model.model_fields)
    for f in model.model_fields.values():
        stack = [f.annotation]
        while stack:
            t = stack.pop()
            if isinstance(t, type) and issubclass(t, BaseModel):
                names |= walk_field_names(t, seen)
            stack += get_args(t)
    return names


def test_no_prose_fields() -> None:
    for model in (*FEATURES, MapLayer, SpotsOut):
        assert not (PROSE | PER_GAME) & walk_field_names(model), model
    assert {"games", "wins"}.isdisjoint(walk_field_names(OverviewOut))  # no bare count by a Rate


def test_the_map_views_carry_no_raw_position() -> None:
    for model in (OperatorTimingOut, MapLayer, SpotsOut):
        assert not RAW & walk_field_names(model), model
