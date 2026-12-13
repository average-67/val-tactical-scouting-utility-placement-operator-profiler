# Passes over rows in memory: no database, no files.

import json
from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.floor import GRID_CM, MIN_CELL, MIN_GAMES
from val_scout.core.rules import EXPORT_VERSION
from val_scout.core.windows import split_opponent
from val_scout.dao.answers import AnswerKey
from val_scout.dao.app_schema import pack
from val_scout.export.privacy.relations import WINDOWED
from val_scout.export.privacy.settle import publish, settle_cells

if TYPE_CHECKING:
    from pydantic import BaseModel

    from val_scout.export.kept_rows import Kept
    from val_scout.export.privacy.kept import KeptUnits

type Row = dict[str, object]
type Groups = dict[
    str, list[tuple[str, list[str]]]
]  # team -> (window, its kept maps); an opponent's slice has the window "<window>><opponent>"


def json_text(value: object) -> str:
    return json.dumps(value, separators=(",", ":"), sort_keys=True)


# a feature's answer as its JSON text at once: tens of thousands of matchups would not fit in
# memory as Python objects
def dump(model: BaseModel | None) -> str | None:
    return None if model is None else json_text(publish(model))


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


# A cell in a season and in its events (and in all over its seasons), and in a window and its maps,
# must differ by 0 or 2+, or subtracting the shown ones gives one map back: hide the smallest part
# still shown. An opponent's slice is settled in its own window "<window>><opponent>".
def settle_windows(kept: KeptUnits, out: list[Row]) -> None:
    cells: dict[tuple, dict[tuple[str, str], Row]] = defaultdict(dict)
    for r in out:
        if r["feature"] in WINDOWED and r["payload"]:
            key = AnswerKey.of_row(r)
            cells[key.team, key.feature][key.slice_window, key.map] = r
    for (team, feature), found in cells.items():
        bodies = {cell: json.loads(str(r["payload"])) for cell, r in found.items()}
        if settle_cells(feature, kept.tree(team), bodies):  # untouched: the stored text stands
            for cell, r in found.items():
                r["payload"] = json_text(bodies[cell])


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
        "rules": {"cell_cm": GRID_CM, "min_cell": MIN_CELL, "min_games": MIN_GAMES},
        "rows": {name: len(found) for name, found in sorted(tables.items())},
    }
    return [(k, json_text(v)) for k, v in values.items()]
