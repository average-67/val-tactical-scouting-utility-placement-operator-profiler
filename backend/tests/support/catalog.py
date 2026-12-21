# A small app database holding only what the request checks read: the teams and their windows.

import json
from typing import TYPE_CHECKING

from val_scout.core.rules import EXPORT_VERSION
from val_scout.dao.app_schema import ANSWER_KEY, metadata, pack
from val_scout.dao.build_store import write
from val_scout.dao.catalog import Catalog
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from pathlib import Path

GAMES = {
    "alpha": {"all": 9, "2025": 4, "2026": 5, "cup-2026": 5},
    "beta": {"all": 5, "2026": 5},
    "gamma": {"all": 3, "2024": 3},
}


def catalog_of(
    path: Path,
    games: dict[str, dict[str, int]] = GAMES,
    also: dict[str, dict[str, list[str]]] | None = None,
    meta: dict[str, dict] | None = None,
    detail: dict[str, dict[str, int]] | None = None,
) -> Catalog:
    teams = [(t, t.upper(), t[:3].upper(), "", n["all"], 0, 0) for t, n in games.items()]
    answers = []
    for team, by_window in games.items():
        shown = (also or {}).get(team, {})
        windows = []
        for w, n in by_window.items():
            entry = {"value": w, "played": n, "also": shown.get(w, [])}
            if detail is not None and w in detail.get(team, {}):
                entry["detail"] = detail[team][w]
            windows.append(entry)
        key = dict.fromkeys(ANSWER_KEY, "") | {"feature": "filters", "team": team}
        answers.append(
            (
                *key.values(),
                pack(
                    json.dumps(
                        {"windows": windows, "seasons": [], "events": [], "patches": []}
                        | ({"meta": meta[team]} if meta and team in meta else {})
                    )
                ),
            )
        )
    windows = [(t, w, n) for t, by_window in games.items() for w, n in by_window.items()]
    manifest = [("version", json.dumps(EXPORT_VERSION))]
    tables = {
        "catalog_teams": teams,
        "catalog_windows": windows,
        "answers": answers,
        "manifest": manifest,
    }
    write(tables, path, metadata)
    return Catalog(connect(path, read_only=True))
