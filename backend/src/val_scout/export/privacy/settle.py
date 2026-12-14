# The writer's repairs of what the relations (relations.py) find: hide the smallest shown part
# until no total minus its shown parts leaves one game. Only the export writes; the leak scan
# (export/leak/) reads relations and never settles.

from typing import TYPE_CHECKING

from val_scout.core.evidence import Rate
from val_scout.core.floor import is_rate, one_game, without_remainder
from val_scout.export.privacy.relations import (
    SLICED,
    Cell,
    Json,
    MapRelation,
    Relation,
    across_maps,
    across_slices,
    filter_window_relations,
    inside,
    one_game_left,
    one_map_left,
    window_relations,
)
from val_scout.schemas.enums import OPERATOR_FEATURES, Feature, Stance
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.veto import VetoOut

if TYPE_CHECKING:
    from pydantic import BaseModel

    from val_scout.export.privacy.relations import WindowTree
    from val_scout.schemas.habits import HabitsOut


CONTAINERS = (dict, list)  # a constant tuple: `dict | list` is rebuilt at every call


# a habit's `shrunk` is computed from its rate and the league's: with either hidden it goes too
def _hidden(habit: Json) -> bool:
    return any(
        isinstance(habit.get(k), dict) and habit[k].get("hidden") for k in ("rate", "league")
    )


def _drop_shrunk(bodies: dict[Cell, Json], key: str, nested: str | None = None) -> bool:
    found = [
        h
        for body in bodies.values()
        for outer in body[key]
        for h in (outer.get(nested, []) if nested else [outer])
    ]
    stale = [h for h in found if h.get("shrunk") is not None and _hidden(h)]
    for h in stale:
        h["shrunk"] = None
    return bool(stale)


def hide(rate: Json) -> None:
    unit = rate.get("unit", "maps")
    rate.clear()
    rate.update(Rate(x=0, n=0, unit=unit, hidden=True).model_dump(mode="json"))


# a rate over one game is that game: any published Rate with n = 1, whatever its unit, is a hidden
# 0 of 0
def no_single_games(value: object) -> object:
    if isinstance(value, dict):
        if is_rate(value) and one_game(value["n"]):
            return Rate(x=0, n=0, unit=value["unit"], hidden=True).model_dump(mode="json")
        # scalars are kept as they are without a call: most nodes of an answer are scalars
        found = {
            k: no_single_games(v) if isinstance(v, CONTAINERS) else v for k, v in value.items()
        }
        rate = found.get("rate")
        if found.get("shrunk") is not None and _hidden(found):
            found["shrunk"] = None
        if "stance" in found and isinstance(rate, dict) and rate.get("hidden"):
            found["stance"] = Stance.none.value
        return found
    if isinstance(value, list):
        return [no_single_games(v) if isinstance(v, CONTAINERS) else v for v in value]
    return value


# a holder row whose rounds held are hidden shows nothing else: its other counts would give the
# held rounds back (`won_with` n is the rounds he held)
def _hide_blocks(body: Json) -> bool:
    changed = False

    def hide_all(value: object) -> None:
        nonlocal changed
        if isinstance(value, dict):
            if is_rate(value):
                if not value.get("hidden"):
                    hide(value)
                    changed = True
            else:
                for v in value.values():
                    hide_all(v)

    for key in ("by_agent", "by_player"):
        for row in body.get(key, []):
            if row["held"].get("hidden"):
                hide_all({k: v for k, v in row.items() if k not in ("held", key[3:])})
    return changed


# a site-read cell with a hidden count shows nothing: its hits would give the rounds back
def _hide_cells(body: Json) -> bool:
    changed = False
    for cell in (c for key in ("cells", "league") for c in body[key]):
        if cell["rounds"].get("hidden") or any(h["rate"].get("hidden") for h in cell["hits"]):
            for rate in (cell["rounds"], *(h["rate"] for h in cell["hits"])):
                if not rate.get("hidden"):
                    hide(rate)
                    changed = True
    return changed


def _hide_in_bodies(feature: str, bodies: dict[Cell, Json]) -> bool:
    if feature == Feature.site_read:
        return any(_hide_cells(b) for b in bodies.values())
    return feature in OPERATOR_FEATURES and any(_hide_blocks(b) for b in bodies.values())


# a part hidden here no longer counts, so the loop goes on while one game is still left and a part
# is still shown
def _settle(relation: Relation) -> bool:
    changed = False
    while one_game_left(relation):
        shown = [p for p in relation.parts if p["n"] > 0]
        if not shown:
            break
        # a part that adds 0 to the count left cannot fix it: take one that adds, if any
        adding = [p for p in shown if p[relation.field] > 0] or shown
        # the smallest sample; for parts counted by x, of those the smallest x
        hide(min(adding, key=lambda p: (p["n"], p[relation.field])))
        changed = True
    return changed


# every relation of one feature of one team, settled together: across the windows on each map and
# across the maps of each window, since a cell hidden for one can leave one game for the other
def settle_cells(
    feature: str,
    tree: WindowTree,
    bodies: dict[Cell, Json],
    league_windows: dict[str, str] | None = None,
) -> bool:
    def relations() -> list[Relation]:
        found: list[Relation] = []
        for m in sorted({m for _, m in bodies}):
            found += window_relations(
                feature,
                tree,
                {w: b for (w, mm), b in bodies.items() if mm == m},
                league_windows,
            )
        for window in sorted({w for w, _ in bodies}):
            here = {m: b for (w, m), b in bodies.items() if w == window}
            if feature in SLICED:
                found += across_slices(feature, here)
            elif feature == Feature.habits and "" in here:
                found += across_maps(here[""], [b for m, b in sorted(here.items()) if m])
        return found

    # a total is read when its relation is built: after a part is hidden for another relation
    # the totals change, so build them again until nothing is hidden
    changed = False
    while True:
        found = settle(relations())
        if not _hide_in_bodies(feature, bodies) and not found:
            break
        changed = True
    if feature == Feature.habits and _drop_shrunk(bodies, "habits"):
        changed = True
    if feature == Feature.players and _drop_shrunk(bodies, "players", "follow_ups"):
        changed = True
    return changed  # False: no body was touched, so a caller can keep its stored text


def settle(relations: list[Relation]) -> bool:
    any_change = False
    while True:
        changed = [_settle(r) for r in relations]  # every relation, not only up to the first
        if not any(changed):
            return any_change
        any_change = True


# what a request adds to a stored answer (`scope`, the Operator's `weapons`) is never stored
REQUEST_FIELDS = {"scope", "weapons"}


def publish(model: BaseModel) -> object:
    body = no_single_games(model.model_dump(mode="json", exclude=REQUEST_FIELDS))
    feature = {OverviewOut: "overview", OperatorOut: "operator", VetoOut: "veto"}.get(
        type(model), ""
    )
    if isinstance(body, dict):
        while settle(inside(feature, body)) | _hide_blocks(body):
            pass
    return body


# the habits of one team in one window as published: `by_map` is keyed by map name, "" for all maps
def publish_habits(models: dict[str, HabitsOut]) -> dict[str, Json]:
    dumped = {
        m: no_single_games(h.model_dump(mode="json", exclude=REQUEST_FIELDS))
        for m, h in models.items()
    }
    bodies: dict[str, Json] = {m: d for m, d in dumped.items() if isinstance(d, dict)}
    if "" in bodies:
        settle(across_maps(bodies[""], [b for m, b in sorted(bodies.items()) if m]))
    return bodies


# hide the smallest shown part of a relation that leaves one map, until none does
def settle_opponent_maps(relations: list[MapRelation]) -> None:
    while bad := next((r for r in relations if one_map_left(r)), None):
        total, parts = bad
        whole = total["played"] if isinstance(total, dict) else total
        sizes = {i: p["played"] for i, p in enumerate(parts) if p["played"] is not None}
        for i in sizes.keys() - without_remainder(sizes, whole).keys():
            parts[i]["played"] = None


def settle_filter_windows(tree: WindowTree, entries: list[dict]) -> list[dict]:
    settle_opponent_maps(filter_window_relations(tree, entries))
    return [entry for entry in entries if entry["played"] is not None]
