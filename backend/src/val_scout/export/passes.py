# Passes over rows in memory: no database, no files.

import json
from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.floor import GRID_CM
from val_scout.core.rules import EXPORT_VERSION
from val_scout.core.windows import split_opponent
from val_scout.dao.answers import AnswerKey
from val_scout.dao.app_schema import pack
from val_scout.schemas.enums import Feature
from val_scout.schemas.maps import MapLayer
from val_scout.services.maps import drawn_casts

if TYPE_CHECKING:
    from pydantic import BaseModel

    from val_scout.export.kept_rows import Kept

type Row = dict[str, object]
type Groups = dict[
    str, list[tuple[str, list[str]]]
]  # team -> (window, its kept maps); an opponent's slice has the window "<window>><opponent>"


def json_text(value: object) -> str:
    return json.dumps(value, separators=(",", ":"), sort_keys=True)


# what a request adds to a stored answer (`scope`, the Operator's `weapons`) is never stored
REQUEST_FIELDS = {"scope", "weapons"}


# a feature's answer as its JSON text at once: tens of thousands of matchups would not fit in
# memory as Python objects
def dump(model: BaseModel | None) -> str | None:
    if model is None:
        return None
    return json_text(model.model_dump(mode="json", exclude=REQUEST_FIELDS))


# the spots table says how many casts of each ability the utility layer of the same key draws
def attach_drawn(out: list[Row]) -> None:
    def where(r: Row) -> tuple:
        key = AnswerKey.of_row(r)
        return key.team, key.window, key.opponent, key.map

    layers = {
        where(r): MapLayer.model_validate_json(str(r["payload"]))
        for r in out
        if r["feature"] == Feature.maps_utility and r["payload"]
    }
    for r in out:
        if r["feature"] == Feature.spots and r["payload"] and (found := layers.get(where(r))):
            body = json.loads(str(r["payload"]))
            drawn = drawn_casts(found)
            for a in body["abilities"]:
                a["drawn"] = drawn.get(a["ability"], 0)
            r["payload"] = json_text(body)


def group(kept: list[Kept], teams: Groups | None = None) -> Groups:
    out: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for team, window, m in sorted({(k.team, k.window, k.map) for k in kept}):
        # opponent slices only for teams in the catalog
        if teams is None or split_opponent(window)[1] in teams:
            out[team][window].append(m)
    return {t: sorted(ws.items()) for t, ws in sorted(out.items())}


def window_counts(kept: list[Kept]) -> list[tuple]:
    played: dict[tuple[str, str], set[str]] = defaultdict(set)
    for k in kept:
        played[k.team, k.window].add(k.game)
    return [(team, window, len(found)) for (team, window), found in sorted(played.items())]


# stored under the window, the opponent in the key
def split_slices(out: list[Row]) -> None:
    for r in out:
        base, opponent = split_opponent(str(r["window"]))
        if opponent:
            r["window"], r["opponent"] = base, opponent


def answers_table(found: list[Row]) -> list[tuple]:
    return [
        (
            *AnswerKey.of_row(r),
            pack(r["payload"] if isinstance(r["payload"], str) else json_text(r["payload"])),
        )
        for r in found
        if r["payload"] not in ([], {}, None)
    ]


def manifest(tables: dict[str, list[tuple]], data_cut: str, maps: int) -> list[tuple[str, str]]:
    values = {
        "version": EXPORT_VERSION,
        "data_cut": data_cut,
        "maps": maps,
        "teams": len(tables["catalog_teams"]),
        "rules": {"cell_cm": GRID_CM},
        "rows": {name: len(found) for name, found in sorted(tables.items())},
    }
    return [(k, json_text(v)) for k, v in values.items()]
