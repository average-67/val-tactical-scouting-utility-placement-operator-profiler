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
from val_scout.core.windows import OPP, opponent_key, split_opponent
from val_scout.dao import app_schema
from val_scout.dao.app_schema import ANSWER_KEY
from val_scout.dao.build_store import write
from val_scout.dao.engine import connect
from val_scout.export import answers, claims, keep
from val_scout.export.check import Finding, Kept, Known, scan
from val_scout.export.counters import outlines, teams
from val_scout.export.evaluation import evaluate
from val_scout.export.near import near_casts
from val_scout.export.pool import Jobs
from val_scout.export.remainder import (
    WINDOWED,
    published,
    published_habits,
    settle_cells,
    window_tree,
)
from val_scout.schemas.enums import Feature, Weapon, weapon_feature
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
    from collections.abc import Collection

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
    opponents = _opponent_groups(conn, groups)
    suppressed: list[dict[str, object]] = []
    # the maps run in the workers while this process does the rest
    with _jobs(
        conn, {t: [*ws, *opponents.get(t, [])] for t, ws in groups.items()}, workers
    ) as jobs:
        catalog_teams = teams(conn)
        outline, labels = outlines(conn)
        catalog_windows = _windows(conn)
        tables: dict[str, list[tuple]] = {
            "catalog_teams": catalog_teams,
            "outline": outline,
            "labels": labels,
            "catalog_windows": catalog_windows,
        }
        features = _features(conn, (groups, opponents), suppressed, evaluation, jobs)
        found = answers.filters(conn, groups) + answers.opponent_rows(conn, features) + features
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


# team -> (window "<window>><opponent>", maps) of the opponent slices, for teams in the catalog
def _opponent_groups(conn: Connection, groups: dict) -> dict[str, list[tuple[str, list[str]]]]:
    found = sorted({(k.team, k.window, k.map) for k in keep.opponent_windows(conn)})
    out: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for team, window, m in found:
        if split_opponent(window)[1] in groups:
            out[team][window].append(m)
    return {t: sorted(ws.items()) for t, ws in sorted(out.items())}


def _features(
    conn: Connection,
    groups: tuple[dict, dict],
    suppressed: list[dict[str, object]],
    evaluation: Evaluation,
    jobs: Jobs[Job, MapRows],
) -> list[dict[str, object]]:
    out = _windows_of_teams(conn, groups[0], suppressed, groups[1])
    out += _assemble(conn, jobs.results())
    _settle_spots(conn, out)
    out.append(answers.row(Feature.reference, _dump(reference.build(conn, evaluation))))
    return out


def _weapon_models(
    conn: Connection, tid: str, window: str, m: str | None
) -> list[tuple[Feature, BaseModel | None]]:
    return [
        (weapon_feature(Feature.operator, w), operator.build(conn, tid, window, m, w))
        for w in Weapon
    ]


def _windows_of_teams(
    conn: Connection,
    groups: dict,
    suppressed: list[dict[str, object]],
    opponents: dict | None = None,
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
                *_weapon_models(conn, tid, window, None),
            ):
                out.append(answers.row(feature, _dump(model), team=team, window=window))
                # a veto over one vetoed series is left out by the floor; over none, no data
                if (
                    feature == Feature.veto
                    and model is None
                    and len(veto.series(conn).get((tid, window), [])) == 1
                ):
                    suppressed.append(answers.row(feature, None, team=team, window=window))
            for m in kept_maps:
                for feature, model in (
                    (Feature.players, players.build(conn, tid, window, m)),
                    *_weapon_models(conn, tid, window, m),
                ):
                    out.append(answers.row(feature, _dump(model), team=team, window=window, map=m))
            found = {m: habits.build(conn, tid, window, m or None) for m in ("", *kept_maps)}
            for m, body in published_habits(found).items():
                out.append(
                    answers.row(Feature.habits, _json(body), team=team, window=window, map=m)
                )
    out += _opponent_answers(conn, opponents or {})
    _settle_windows(conn, out)
    for r in out:  # stored under the window, the opponent in the key
        base, opponent = split_opponent(str(r["window"]))
        if opponent:
            r["window"], r["opponent"] = base, opponent
    return out


# the Operator against each opponent, by window name "<window>><opponent>" until it is settled
def _opponent_answers(conn: Connection, opponents: dict) -> list[dict[str, object]]:
    ids = rows.team_ids(conn)
    return [
        answers.row(feature, _dump(model), team=team, window=window, map=m)
        for team, by_window in opponents.items()
        for window, kept_maps in by_window
        for m in ("", *kept_maps)
        for feature, model in _weapon_models(conn, ids[team], window, m or None)
    ]


# A cell in a season and in its events (and in all over its seasons), and in a window and its maps,
# must differ by 0 or 2+, or subtracting the shown ones gives one map back: hide the smallest part
# still shown.
def _settle_windows(conn: Connection, out: list[dict[str, object]]) -> None:
    kept = Kept.of(conn)
    cells: dict[tuple, dict[tuple[str, str], dict[str, object]]] = defaultdict(dict)
    for r in out:
        if r["feature"] in WINDOWED and r["payload"]:
            cells[r["team"], r["feature"]][str(r["window"]), str(r.get("map", ""))] = r
    for (team, feature), group in cells.items():
        bodies = {cell: json.loads(str(r["payload"])) for cell, r in group.items()}
        tree = window_tree(str(team), kept.window_kinds, kept.season_events, kept.members)
        settle_cells(str(feature), tree, bodies)
        for cell, r in group.items():
            r["payload"] = _json(bodies[cell])


# The spots' ability tables across windows and the opponents under them, settled like the
# Operator: each slice is read in its own window "<window>><opponent>" while it is settled.
def _settle_spots(conn: Connection, out: list[dict[str, object]]) -> None:
    found = [r for r in out if r["feature"] == Feature.spots]
    for r in found:
        if r.get("opponent"):
            r["window"] = opponent_key(str(r["window"]), str(r["opponent"]))
    _settle_windows(conn, found)
    for r in found:
        r["window"] = split_opponent(str(r["window"]))[0]


@dataclass(slots=True)
class MapRows:
    out: list[dict[str, object]] = field(default_factory=list)
    base: list[tuple[str, str, list[Counter]]] = field(default_factory=list)  # team, window
    pairs: list[tuple[tuple[str, str, str], list[Counter]]] = field(default_factory=list)
    located: dict[tuple[str, str, str], spots.Located] = field(default_factory=dict)


# One map, window by window, so spots read the map's casts once; pairs with no nearby casts
# store nothing. A map needs nothing from another map, so maps can run in separate processes.
def _map_models(
    conn: Connection, tid: str, window: str, m: str
) -> list[tuple[Feature, BaseModel | None]]:
    return [
        *(
            (
                weapon_feature(Feature.operator_timing, w),
                operator_timing.build(conn, tid, window, m, w),
            )
            for w in Weapon
        ),
        (Feature.maps_utility, maps.build(conn, tid, window, m)),
    ]


def map_rows(
    conn: Connection, groups: dict, m: str, only: Collection[str] | None = None
) -> MapRows:
    ids = rows.team_ids(conn)
    names = {tid: team for team, tid in ids.items() if team in groups}
    found_here = sorted(
        (window, team)
        for team, by_window in groups.items()
        for window, kept_maps in by_window
        if m in kept_maps and (only is None or window in only)
    )
    result = MapRows()
    for window, here in groupby(found_here, key=itemgetter(0)):
        targets = {}
        if OPP in window:  # an opponent's slice has the timing, the utility map and spots only
            base, opponent = split_opponent(window)
            for _, team in here:
                result.out += [
                    answers.row(feature, _dump(model), team=team, window=base, opponent=opponent)
                    | {"map": m}
                    for feature, model in (
                        *_map_models(conn, ids[team], window, m),
                        (Feature.spots, spots.build(conn, ids[team], window, m)),
                    )
                ]
            continue
        for _, team in here:
            tid = ids[team]
            for feature, model in (
                *_map_models(conn, tid, window, m),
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


type Job = tuple[str, int]  # a map and the number of its run of windows


# A map's windows are cut into runs of about equal work so the biggest maps do not set the time.
def _plan(groups: dict, workers: int) -> dict[Job, list[str]]:
    teams: dict[tuple[str, str], int] = defaultdict(int)  # (map, window) -> teams
    for by_window in groups.values():
        for window, kept_maps in by_window:
            for m in kept_maps:
                teams[m, window] += 1
    cap = max(1, sum(teams.values()) // (2 * workers)) if workers > 1 else sum(teams.values())
    plan: dict[Job, list[str]] = {}
    for m in sorted({m for m, _ in teams}):
        runs: list[list[str]] = [[]]
        load = 0
        for window in sorted(w for mm, w in teams if mm == m):
            if runs[-1] and load + teams[m, window] > cap:
                runs.append([])
                load = 0
            runs[-1].append(window)
            load += teams[m, window]
        plan.update({(m, i): run for i, run in enumerate(runs)})
    return plan


def _cost(groups: dict, plan: dict[Job, list[str]]) -> dict[Job, int]:
    return {
        job: sum(
            m == job[0] and window in plan[job]
            for by_window in groups.values()
            for window, kept_maps in by_window
            for m in kept_maps
        )
        for job in plan
    }


def _run_of(conn: Connection, job: Job, context: tuple[dict, dict[Job, list[str]]]) -> MapRows:
    groups, plan = context
    return map_rows(conn, groups, job[0], plan[job])


def _jobs(conn: Connection, groups: dict, workers: int) -> Jobs[Job, MapRows]:
    plan = _plan(groups, workers)
    return Jobs(conn, _cost(groups, plan), _run_of, (groups, plan), workers)


def places(conn: Connection, groups: dict, workers: int = 1) -> list[dict[str, object]]:
    with _jobs(conn, groups, workers) as jobs:
        return _assemble(conn, jobs.results())


def _assemble(conn: Connection, done: dict[Job, MapRows]) -> list[dict[str, object]]:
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
