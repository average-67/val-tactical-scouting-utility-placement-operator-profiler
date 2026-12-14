# The work of one map: runs in worker processes, one build connection each, and in this process
# without workers.

from collections import defaultdict
from dataclasses import dataclass, field
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from val_scout.core.windows import is_opponent_window, split_opponent
from val_scout.dao.build_pool import Jobs
from val_scout.export import answer_rows
from val_scout.export.near import near_casts
from val_scout.export.passes import dump
from val_scout.schemas.enums import Feature, Weapon, weapon_feature
from val_scout.schemas.matchup import CountersOut
from val_scout.services import maps, matchup, rows
from val_scout.services.operator import timing as operator_timing
from val_scout.services.spots import build as spots

if TYPE_CHECKING:
    from collections.abc import Collection

    from pydantic import BaseModel
    from sqlalchemy import Connection

    from val_scout.schemas.matchup import Counter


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
        if is_opponent_window(
            window
        ):  # an opponent's slice has the timing, the utility map and spots only
            base, opponent = split_opponent(window)
            for _, team in here:
                result.out += [
                    answer_rows.row(feature, dump(model), team=team, window=base, opponent=opponent)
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
                    answer_rows.row(feature, dump(model), team=team, window=window, map=m)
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


def jobs(conn: Connection, groups: dict, workers: int) -> Jobs[Job, MapRows]:
    plan = _plan(groups, workers)
    return Jobs(conn, _cost(groups, plan), _run_of, (groups, plan), workers)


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
