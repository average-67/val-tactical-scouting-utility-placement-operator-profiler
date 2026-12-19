# The work of one map: runs in worker processes, one build connection each, and in this process
# without workers.

import collections
import pickle
from collections import defaultdict
from dataclasses import dataclass, field
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence
from val_scout.core.rules import OPERATOR_WINDOWS_TEST
from val_scout.core.windows import is_opponent_window, split_opponent
from val_scout.dao.build_pool import Jobs
from val_scout.export import answer_rows, claims, kept_rows
from val_scout.export.marks import NO_MARKS, Marks, marked, spots_marked
from val_scout.export.near import near_casts
from val_scout.export.passes import dump, dump_spots
from val_scout.schemas.enums import Feature, Weapon, weapon_feature
from val_scout.schemas.maps import MapLayer
from val_scout.schemas.matchup import CountersOut
from val_scout.services import maps, matchup, rows, site_read
from val_scout.services.operator import timing as operator_timing
from val_scout.services.spots import build as spots
from val_scout.services.spots import picks

if TYPE_CHECKING:
    from collections.abc import Callable, Collection

    from pydantic import BaseModel
    from sqlalchemy import Connection

    from val_scout.schemas.matchup import Counter
    from val_scout.schemas.operator_timing import OperatorTimingOut


@dataclass(slots=True)
class MapRows:
    out: list[dict[str, object]] = field(default_factory=list)
    base: list[tuple[str, str, list[Counter]]] = field(default_factory=list)  # team, window
    pairs: list[tuple[tuple[str, str, str], list[Counter]]] = field(default_factory=list)
    located: dict[tuple[str, str, str], spots.Located] = field(default_factory=dict)
    framed: dict[tuple[str, str, str], bytes] = field(default_factory=dict)  # one process's located
    packed: dict[int, list[bytes]] = field(default_factory=lambda: defaultdict(list))  # by share


def _timed(model: OperatorTimingOut, weapon: Weapon, evidence: Evidence) -> OperatorTimingOut:
    if weapon != Weapon.operator or evidence == Evidence.history:
        return model
    return model.model_copy(update={"evidence": evidence, "test": OPERATOR_WINDOWS_TEST})


# One map, window by window, so spots read the map's casts once; pairs with no nearby casts
# store nothing. A map needs nothing from another map, so maps can run in separate processes.
def _map_models(
    conn: Connection, tid: str, window: str, m: str, timing: Evidence
) -> list[tuple[Feature, BaseModel | None]]:
    return [
        *(
            (
                weapon_feature(Feature.operator_timing, w),
                _timed(operator_timing.build(conn, tid, window, m, w), w, timing),
            )
            for w in Weapon
        ),
        (Feature.maps_utility, maps.build(conn, tid, window, m)),
    ]


# `drawn` of the spots answer comes from the utility layer of the same key, built next to it
def _dumped(
    models: list[tuple[Feature, BaseModel | None]],
) -> list[tuple[Feature, bytes | None]]:
    layer = next((m for f, m in models if f == Feature.maps_utility), None)
    layer = layer if isinstance(layer, MapLayer) else None
    return [(f, dump_spots(m, layer) if f == Feature.spots else dump(m)) for f, m in models]


# an opponent's slice has the timing, the utility map and spots only
def _slice_rows(
    conn: Connection,
    result: MapRows,
    where: tuple[str, str, dict[str, str]],
    teams: list[str],
    marks: Marks,
) -> None:
    window, m, ids = where
    base, opponent = split_opponent(window)
    for team in teams:
        result.out += [
            answer_rows.row(feature, payload, team=team, window=base, opponent=opponent)
            | {"map": m}
            for feature, payload in _dumped(
                [
                    *_map_models(conn, ids[team], window, m, marks.timing),
                    (Feature.spots, spots_marked(spots.build(conn, ids[team], window, m), marks)),
                ]
            )
        ]


# the reads of a job's windows (and the league windows its spots compare with), made once for all
# of them, so the job holds those windows and no others
def _prepare(conn: Connection, m: str, found_here: list[tuple[str, str]]) -> None:
    mine = {w for w, _ in found_here}
    spots.place.prepare(
        conn, m, mine | {rows.league_window(conn, t, split_opponent(w)[0]) for w, t in found_here}
    )
    maps.cast_cells.prepare(conn, m, mine)
    for weapon in operator_timing.LAYERED:
        operator_timing.holder_cells.prepare(conn, (weapon, m), mine)
        operator_timing.kill_lines.prepare(conn, (weapon, m), mine)


def map_rows(  # noqa: PLR0913 - a job's inputs; `flush` is the export's hook
    conn: Connection,
    groups: dict,
    m: str,
    only: Collection[str] | None = None,
    marks: Marks = NO_MARKS,
    *,
    flush: Callable[[MapRows], None] | None = None,
) -> MapRows:
    ids = rows.team_ids(conn)
    names = {tid: team for team, tid in ids.items() if team in groups}
    found_here = sorted(
        (window, team)
        for team, by_window in groups.items()
        for window, kept_maps in by_window
        if m in kept_maps and (only is None or window in only)
    )
    _prepare(conn, m, found_here)
    result = MapRows()
    for window, here in groupby(found_here, key=itemgetter(0)):
        if flush:
            flush(result)  # the previous window's located leave memory before this one's work
        targets = {}
        if is_opponent_window(window):
            _slice_rows(conn, result, (window, m, ids), [t for _, t in here], marks)
            continue
        for _, team in here:
            tid = ids[team]
            for feature, payload in _dumped(
                [
                    *_map_models(conn, tid, window, m, marks.timing),
                    (Feature.spots, spots_marked(spots.build(conn, tid, window, m), marks)),
                    (Feature.site_read, site_read.build(conn, tid, window, m, marks.site)),
                ]
            ):
                result.out.append(
                    answer_rows.row(feature, payload, team=team, window=window, map=m)
                )
            located = spots.located(conn, tid, window, m)
            result.located[tid, window, m] = located
            targets[team] = (
                [(marked(s, marks), at) for s, at in picks.counter_spots(located[1])]
                if located
                else []
            )
        at = {ids[t]: [centre for _, centre in found] for t, found in targets.items() if found}
        for team, found in targets.items():
            result.base.append((team, window, matchup.counters(m, found, None)))
        for (tid, oid), near in near_casts(spots.place(conn, window, m), at).items():
            team, opponent = names[tid], names.get(oid)
            if opponent is not None and any(w == window for w, _ in groups[opponent]):
                found = matchup.counters(m, targets[team], near)
                result.pairs.append(((team, opponent, window), [c for c in found if c.clear_with]))
    if flush:
        flush(result)
    return result


type Job = tuple[str, int]  # a map and the number of its run of windows


# What a unit (team, window, map) costs: its games, since its casts and spot search grow with them.
# A window of many games (all, a season) weighs far more than a last-5 window, which the count of
# teams alone missed.
type Games = dict[tuple[str, str, str], int]


def _units(groups: dict, games: Games) -> dict[tuple[str, str], int]:
    out: dict[tuple[str, str], int] = defaultdict(int)  # (map, window) -> weight over teams
    for team, by_window in groups.items():
        for window, kept_maps in by_window:
            for m in kept_maps:
                out[m, window] += games.get((team, window, m), 1)
    return out


# A run is a set of whole windows of one map: a window's teams are matched against each other, so
# a window is never cut, and a map needs nothing from another map or another run of it. The map's
# windows (sorted by name) are cut into runs of about equal weight so the biggest maps do not set
# the time.
def _plan(groups: dict, workers: int, games: Games) -> dict[Job, list[str]]:
    teams = _units(groups, games)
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


def _cost(groups: dict, plan: dict[Job, list[str]], games: Games) -> dict[Job, int]:
    teams = _units(groups, games)
    return {job: sum(teams[job[0], window] for window in plan[job]) for job in plan}


# In a worker the located spots leave as pickles by claim share (pickling here, in parallel, not in
# the export process); `packed` is the number of shares, 0 in one process, where each is kept as
# its own frame. Both happen window by window, so the live objects of a job are never all held.
def _run_of(
    conn: Connection, job: Job, context: tuple[dict, dict[Job, list[str]], int, Marks]
) -> MapRows:
    groups, plan, packed, marks = context
    share_of = claims.share_index(rows.team_ids(conn), packed) if packed else {}

    def flush(found: MapRows) -> None:
        spots.located.forget()
        if not found.located:
            return
        if not packed:
            found.framed |= {k: spots.located.frame(v) for k, v in found.located.items()}
        else:
            by_share: dict[int, dict] = defaultdict(dict)
            for key, located in found.located.items():
                by_share[share_of[key[0]]][key] = located
            for k, part in by_share.items():
                found.packed[k].append(pickle.dumps(part, pickle.HIGHEST_PROTOCOL))
        found.located = {}

    return map_rows(conn, groups, job[0], plan[job], marks, flush=flush)


def jobs(
    conn: Connection, groups: dict, workers: int, marks: Marks = NO_MARKS
) -> Jobs[Job, MapRows]:
    games = collections.Counter(
        (k.team, k.window, k.map)
        for k in (*kept_rows.windows(conn), *kept_rows.opponent_windows(conn))
    )
    plan = _plan(groups, workers, games)
    packed = claims.shares(workers) if workers >= 2 and conn.engine.url.database else 0  # noqa: PLR2004
    return Jobs(conn, _cost(groups, plan, games), _run_of, (groups, plan, packed, marks), workers)


# the single-process entry, used by tests
def places(conn: Connection, groups: dict, workers: int = 1) -> list[dict[str, object]]:
    with jobs(conn, groups, workers) as running:
        return assemble(conn, running.results())


def assemble(conn: Connection, done: dict[Job, MapRows]) -> list[dict[str, object]]:
    out: list[dict[str, object]] = []
    base: dict[tuple[str, str], list[Counter]] = defaultdict(list)
    pairs: dict[tuple[str, str, str], list[Counter]] = defaultdict(list)
    for found in done.values():
        spots.located.seed(conn, found.located)
        spots.located.seed_frames(conn, found.framed)
        for k, blobs in found.packed.items():
            spots.located.packed[k].extend(blobs)
        out += found.out
        for team, window, counters in found.base:
            base[team, window] += counters
        for key, counters in found.pairs:
            pairs[key] += counters
    for (team, window), found in sorted(base.items()):
        if found:
            model = CountersOut(counters=found)
            out.append(answer_rows.row(Feature.counters, dump(model), team=team, window=window))
    for (team, opponent, window), found in sorted(pairs.items()):
        key = {"team": team, "window": window, "opponent": opponent}
        out.append(answer_rows.row(Feature.matchup, dump(CountersOut(counters=found)), **key))
    return out
