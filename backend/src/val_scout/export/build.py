# The app database contains aggregates only, subject to the privacy floor (core/floor.py).
# Move into place only after the leak scan, so a deploy cannot pick up a leak.


import json
import os
import tempfile
from collections import defaultdict
from dataclasses import dataclass
from itertools import groupby
from pathlib import Path
from typing import TYPE_CHECKING

from val_scout.core.floor import GRID_CM, MIN_CELL, MIN_GAMES
from val_scout.core.rules import EXPORT_VERSION
from val_scout.dao import app_schema
from val_scout.dao.app_schema import ANSWER_KEY
from val_scout.dao.build_store import write
from val_scout.dao.engine import connect
from val_scout.export import answers, claims, keep
from val_scout.export.check import Finding, Kept, Known, scan
from val_scout.export.counters import outlines, teams
from val_scout.export.evaluation import evaluate
from val_scout.export.near import near_casts
from val_scout.export.remainder import (
    WINDOWED,
    published,
    published_habits,
    settle,
    window_relations,
    window_tree,
)
from val_scout.schemas.enums import Feature
from val_scout.schemas.matchup import CountersOut
from val_scout.services import (
    habits,
    maps,
    matchup,
    operator,
    operator_timing,
    overview,
    players,
    reference,
    rows,
    spots,
    veto,
)

if TYPE_CHECKING:
    from pydantic import BaseModel
    from sqlalchemy import Connection, Engine

    from val_scout.schemas.matchup import Counter
    from val_scout.schemas.reference import Evaluation

# the services' reads kept for one export run
CACHED = (
    keep.windows,
    keep.team_games,
    keep.team_rosters,
    rows.team_ids,
    rows.handles,
    habits.counts,
    overview.records,
    players.pools,
    veto.series,
    operator.held_rounds,
    operator.maps_played,
    operator.holders,
    operator.openings,
    operator_timing.holder_cells,
    operator_timing.stances,
    maps.boxes,
    maps.counted_landmarks,
    maps.cast_cells,
    spots.map_places,
    spots.located,
)


@dataclass(frozen=True, slots=True)
class Manifest:
    answers: int
    rows: dict[str, int]  # per app table
    issues: tuple[Finding, ...]

    @property
    def findings(self) -> int:
        return len(self.issues)


def same_output(build: Path, out: Path) -> bool:
    return build.resolve() == out.resolve() or (
        build.exists() and out.exists() and build.samefile(out)
    )


# Without a cached evaluation the export runs the repeat tests itself.
def run(build: Engine, out: Path, evaluation: Evaluation | None = None) -> Manifest:
    if build.url.database and same_output(Path(build.url.database), out):
        msg = "export output must not replace the build database"
        raise ValueError(msg)
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f".{out.name}.", suffix=".tmp", dir=out.parent)
    tmp = Path(name)
    os.close(fd)
    try:
        tmp.unlink()  # DuckDB creates its own database file.
        # one build connection for the export and the claims check: the check reuses its counts
        with build.connect() as conn:
            try:
                tables = _tables(conn, evaluation or evaluate(conn))
                counts = write(tables, tmp, app_schema.metadata, zstd=True)
                app = connect(tmp, read_only=True)
                try:
                    issues = scan(app, Known.of(build))
                    issues += claims.check(app, build, conn)
                finally:
                    app.dispose()
            finally:
                for read in CACHED:
                    read.cache_clear()
        if not issues:
            tmp.replace(out)
        return Manifest(answers=counts["answers"], rows=counts, issues=tuple(issues))
    finally:
        tmp.unlink(missing_ok=True)


def _tables(conn: Connection, evaluation: Evaluation) -> dict[str, list[tuple]]:
    catalog_teams = teams(conn)
    outline, labels = outlines(conn)
    catalog_windows = _windows(conn)
    tables: dict[str, list[tuple]] = {
        "catalog_teams": catalog_teams,
        "outline": outline,
        "labels": labels,
        "catalog_windows": catalog_windows,
    }
    groups = _groups(conn)
    suppressed: list[dict[str, object]] = []
    found = answers.filters(conn, groups) + _features(conn, groups, suppressed, evaluation)
    # keys the floor left out, without counts: the API tells "too few" from "none"
    tables["suppressed"] = [tuple(r.get(k, "") for k in ANSWER_KEY) for r in suppressed]
    tables["answers"] = [
        (*(r.get(k, "") for k in ANSWER_KEY), _encoded(r["payload"]))
        for r in found
        if r["payload"] not in ([], {}, None)
    ]
    values = {
        "version": EXPORT_VERSION,
        "data_cut": keep.data_cut(conn),
        "maps": len({k.game for k in keep.windows(conn)}),
        "teams": len(tables["catalog_teams"]),
        "rules": {"cell_cm": GRID_CM, "min_cell": MIN_CELL, "min_games": MIN_GAMES},
        "rows": {name: len(found) for name, found in sorted(tables.items())},
    }
    tables["manifest"] = [(k, _json(v)) for k, v in values.items()]
    return tables


def _json(value: object) -> str:
    return json.dumps(value, separators=(",", ":"), sort_keys=True)


def _groups(conn: Connection) -> dict[str, list[tuple[str, list[str]]]]:
    found = sorted({(k.team, k.window, k.map) for k in keep.windows(conn)})
    out: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for team, window, m in found:
        out[team][window].append(m)
    return {t: sorted(ws.items()) for t, ws in sorted(out.items())}


def _features(
    conn: Connection, groups: dict, suppressed: list[dict[str, object]], evaluation: Evaluation
) -> list[dict[str, object]]:
    out = _windows_of_teams(conn, groups, suppressed)
    out += places(conn, groups)
    out.append(answers.row(Feature.reference, _dump(reference.build(conn, evaluation))))
    return out


def _windows_of_teams(
    conn: Connection, groups: dict, suppressed: list[dict[str, object]]
) -> list[dict[str, object]]:
    ids = rows.team_ids(conn)
    out = []
    for team, by_window in groups.items():
        tid = ids[team]
        for window, kept_maps in by_window:
            for feature, model in (
                (Feature.players, players.build(conn, tid, window)),
                (Feature.veto, veto.build(conn, tid, window)),
                (Feature.overview, overview.build(conn, tid, window)),
                (Feature.operator, operator.build(conn, tid, window)),
            ):
                out.append(answers.row(feature, _dump(model), team=team, window=window))
                # a veto over one vetoed series is left out by the floor; over none, no data
                if (
                    feature == Feature.veto
                    and model is None
                    and len(veto.series(conn).get((tid, window), [])) == 1
                ):
                    suppressed.append(answers.row(feature, None, team=team, window=window))
            found = {m: habits.build(conn, tid, window, m or None) for m in ("", *kept_maps)}
            for m, body in published_habits(found).items():
                out.append(
                    answers.row(Feature.habits, _json(body), team=team, window=window, map=m)
                )
    _settle_windows(conn, out)
    return out


# A cell in a season and in its events (and in all over its seasons) must differ by 0 or 2+, or
# subtracting the shown ones gives one map back: hide the smallest part still shown.
def _settle_windows(conn: Connection, out: list[dict[str, object]]) -> None:
    kept = Kept.of(conn)
    cells: dict[tuple, list[dict[str, object]]] = defaultdict(list)
    for r in out:
        if r["feature"] in WINDOWED and r["payload"]:
            cells[r["team"], r["feature"], r.get("map", "")].append(r)
    for (team, feature, _), group in cells.items():
        bodies = {str(r["window"]): json.loads(str(r["payload"])) for r in group}
        tree = window_tree(str(team), kept.window_kinds, kept.season_events)
        settle(window_relations(str(feature), tree, bodies))
        for r in group:
            r["payload"] = _json(bodies[str(r["window"])])


# Walk map by map, then window, so spots read each map's casts once; pairs with no nearby casts
# store nothing.
def places(conn: Connection, groups: dict) -> list[dict[str, object]]:
    ids = rows.team_ids(conn)
    names = {tid: team for team, tid in ids.items() if team in groups}
    out = []
    ordered_places = sorted(
        (m, window, team)
        for team, by_window in groups.items()
        for window, kept_maps in by_window
        for m in kept_maps
    )
    base: dict[tuple[str, str], list[Counter]] = defaultdict(list)
    pairs: dict[tuple[str, str, str], list[Counter]] = defaultdict(list)
    for (m, window), here in groupby(ordered_places, key=lambda p: p[:2]):
        targets = {}
        for _, _, team in here:
            tid = ids[team]
            for feature, model in (
                (Feature.operator_timing, operator_timing.build(conn, tid, window, m)),
                (Feature.maps_utility, maps.build(conn, tid, window, m)),
                (Feature.spots, spots.build(conn, tid, window, m)),
            ):
                out.append(answers.row(feature, _dump(model), team=team, window=window, map=m))
            located = spots.located(conn, tid, window, m)
            targets[team] = matchup.counter_spots(located[1]) if located else []
        at = {ids[t]: [centre for _, centre in found] for t, found in targets.items() if found}
        for team, found in targets.items():
            base[team, window] += matchup.counters(m, found, None)
        for (tid, oid), near in near_casts(spots.place(conn, window, m), at).items():
            team, opponent = names[tid], names.get(oid)
            if opponent is not None and any(w == window for w, _ in groups[opponent]):
                found = matchup.counters(m, targets[team], near)
                pairs[team, opponent, window] += [c for c in found if c.near]
    for (team, window), found in sorted(base.items()):
        if found:
            model = CountersOut(counters=found)
            out.append(answers.row(Feature.counters, _dump(model), team=team, window=window))
    for (team, opponent, window), found in sorted(pairs.items()):
        key = {"team": team, "window": window, "opponent": opponent}
        out.append(answers.row(Feature.matchup, _dump(CountersOut(counters=found)), **key))
    return out


# a feature's answer as its JSON text at once: tens of thousands of matchups would not fit in
# memory as Python objects
def _dump(model: BaseModel | None) -> str | None:
    return None if model is None else _json(published(model))


def _encoded(payload: object) -> str:
    return payload if isinstance(payload, str) else _json(payload)


def _windows(conn: Connection) -> list[tuple]:
    played: dict[tuple[str, str], set[str]] = defaultdict(set)
    for k in keep.windows(conn):
        played[k.team, k.window].add(k.game)
    return [(team, window, len(found)) for (team, window), found in sorted(played.items())]
