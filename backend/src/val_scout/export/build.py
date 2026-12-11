# The app database contains aggregates only, subject to the privacy floor (core/floor.py).
# Move into place only after the leak scan, so a deploy cannot pick up a leak.


import json
import os
import tempfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field
from itertools import groupby
from operator import itemgetter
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
from val_scout.export.pool import MapJobs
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
def run(
    build: Engine, out: Path, evaluation: Evaluation | None = None, workers: int = 1
) -> Manifest:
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
                tables = _tables(conn, evaluation or evaluate(conn, workers), workers)
                counts = write(tables, tmp, app_schema.metadata, zstd=True)
                app = connect(tmp, read_only=True)
                try:
                    issues = _checks(app, build, conn, tmp, workers)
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


def _scan_file(path: Path, known: Known) -> list[Finding]:
    app = connect(path, read_only=True)
    try:
        return scan(app, known)
    finally:
        app.dispose()


# The leak scan and the claim check read the written database independently: with workers the
# scan runs in another process while the claims are counted here; findings keep their order.
def _checks(
    app: Engine, build: Engine, conn: Connection, written: Path, workers: int
) -> list[Finding]:
    known = Known.of(build)
    if workers < 2:  # noqa: PLR2004
        return [*scan(app, known), *claims.check(app, build, conn)]
    with ProcessPoolExecutor(1) as pool:
        pending = pool.submit(_scan_file, written, known)
        claimed = claims.check(app, build, conn)
        return [*pending.result(), *claimed]


def _tables(conn: Connection, evaluation: Evaluation, workers: int) -> dict[str, list[tuple]]:
    groups = _groups(conn)
    suppressed: list[dict[str, object]] = []
    # the maps run in the workers while this process does the rest
    with MapJobs(conn, _load(groups), _map_of, groups, workers) as jobs:
        catalog_teams = teams(conn)
        outline, labels = outlines(conn)
        catalog_windows = _windows(conn)
        tables: dict[str, list[tuple]] = {
            "catalog_teams": catalog_teams,
            "outline": outline,
            "labels": labels,
            "catalog_windows": catalog_windows,
        }
        found = answers.filters(conn, groups) + _features(
            conn, groups, suppressed, evaluation, jobs
        )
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
    conn: Connection,
    groups: dict,
    suppressed: list[dict[str, object]],
    evaluation: Evaluation,
    jobs: MapJobs[MapRows],
) -> list[dict[str, object]]:
    out = _windows_of_teams(conn, groups, suppressed)
    out += _assemble(conn, jobs.results())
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


@dataclass(slots=True)
class MapRows:
    out: list[dict[str, object]] = field(default_factory=list)
    base: list[tuple[str, str, list[Counter]]] = field(default_factory=list)  # team, window
    pairs: list[tuple[tuple[str, str, str], list[Counter]]] = field(default_factory=list)
    located: dict[tuple[str, str, str], spots.Located] = field(default_factory=dict)


# One map, window by window, so spots read the map's casts once; pairs with no nearby casts
# store nothing. A map needs nothing from another map, so maps can run in separate processes.
def map_rows(conn: Connection, groups: dict, m: str) -> MapRows:
    ids = rows.team_ids(conn)
    names = {tid: team for team, tid in ids.items() if team in groups}
    found_here = sorted(
        (window, team)
        for team, by_window in groups.items()
        for window, kept_maps in by_window
        if m in kept_maps
    )
    result = MapRows()
    for window, here in groupby(found_here, key=itemgetter(0)):
        targets = {}
        for _, team in here:
            tid = ids[team]
            for feature, model in (
                (Feature.operator_timing, operator_timing.build(conn, tid, window, m)),
                (Feature.maps_utility, maps.build(conn, tid, window, m)),
                (Feature.spots, spots.build(conn, tid, window, m)),
            ):
                result.out.append(
                    answers.row(feature, _dump(model), team=team, window=window, map=m)
                )
            located = spots.located(conn, tid, window, m)
            result.located[tid, window, m] = located
            targets[team] = matchup.counter_spots(located[1]) if located else []
        at = {ids[t]: [centre for _, centre in found] for t, found in targets.items() if found}
        for team, found in targets.items():
            result.base.append((team, window, matchup.counters(m, found, None)))
        for (tid, oid), near in near_casts(spots.place(conn, window, m), at).items():
            team, opponent = names[tid], names.get(oid)
            if opponent is not None and any(w == window for w, _ in groups[opponent]):
                found = matchup.counters(m, targets[team], near)
                result.pairs.append(((team, opponent, window), [c for c in found if c.near]))
    return result


def _map_of(conn: Connection, m: str, groups: dict) -> MapRows:
    return map_rows(conn, groups, m)


def _load(groups: dict) -> dict[str, int]:
    maps_found = sorted({m for by in groups.values() for _, kept in by for m in kept})
    return {m: sum(m in kept for by in groups.values() for _, kept in by) for m in maps_found}


def places(conn: Connection, groups: dict, workers: int = 1) -> list[dict[str, object]]:
    with MapJobs(conn, _load(groups), _map_of, groups, workers) as jobs:
        return _assemble(conn, jobs.results())


def _assemble(conn: Connection, done: dict[str, MapRows]) -> list[dict[str, object]]:
    out: list[dict[str, object]] = []
    base: dict[tuple[str, str], list[Counter]] = defaultdict(list)
    pairs: dict[tuple[str, str, str], list[Counter]] = defaultdict(list)
    for found in done.values():
        spots.located.seed(conn, found.located)
        out += found.out
        for team, window, counters in found.base:
            base[team, window] += counters
        for key, counters in found.pairs:
            pairs[key] += counters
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
