# `val-scout export`: the app database the API reads, from the build database: aggregates
# only (docs/decisions.md), under the privacy floor (core/floor.py).
#
# It is written next to `out` first and moved into place only after the leak scan finds nothing,
# so a leaking database never sits where a deploy would pick it up.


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
from val_scout.export.check import Finding, Known, scan
from val_scout.export.counters import outlines, teams
from val_scout.export.near import near_casts
from val_scout.export.remainder import published, published_habits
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
    spots.place,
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


def run(build: Engine, out: Path) -> Manifest:
    if build.url.database and same_output(Path(build.url.database), out):
        msg = "export output must not replace the build database"
        raise ValueError(msg)
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f".{out.name}.", suffix=".tmp", dir=out.parent)
    tmp = Path(name)
    os.close(fd)
    try:
        tmp.unlink()  # DuckDB creates its own database file.
        with build.connect() as conn:
            try:
                tables = _tables(conn)
            finally:
                for read in CACHED:
                    read.cache_clear()
        counts = write(tables, tmp, app_schema.metadata, zstd=True)
        app = connect(tmp, read_only=True)
        try:
            issues = scan(app, Known.of(build))
            try:
                issues += claims.check(app, build)
            finally:
                for read in CACHED:
                    read.cache_clear()
        finally:
            app.dispose()
        if not issues:
            tmp.replace(out)
        return Manifest(answers=counts["answers"], rows=counts, issues=tuple(issues))
    finally:
        tmp.unlink(missing_ok=True)


# every app table's rows, in its column order; JSON columns as text
def _tables(conn: Connection) -> dict[str, list[tuple]]:
    tables: dict[str, list[tuple]] = {}
    tables["catalog_teams"] = teams(conn)
    tables["outline"], tables["labels"] = outlines(conn)
    tables["catalog_windows"] = _windows(conn)
    groups = _groups(conn)
    suppressed: list[dict[str, object]] = []
    found = answers.filters(conn, groups) + _features(conn, groups, suppressed)
    # keys the floor left out, without counts: the API tells "too few" from "none"
    tables["suppressed"] = [tuple(r.get(k, "") for k in ANSWER_KEY) for r in suppressed]
    # an empty answer is not stored: a missing one reads as empty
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


# {team: [(window, maps)]} of the kept games.
def _groups(conn: Connection) -> dict[str, list[tuple[str, list[str]]]]:
    found = sorted({(k.team, k.window, k.map) for k in keep.windows(conn)})
    out: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for team, window, m in found:
        out[team][window].append(m)
    return {t: sorted(ws.items()) for t, ws in sorted(out.items())}


# The team features over the build database: players, veto, overview and operator per window,
# habits per window and map (all maps, then each kept map), and the map views per kept map, walked
# window by window and map by map so the spots read each place once, with each team's counter spots
# and the ones each opponent cast near; then the reference.
def _features(
    conn: Connection, groups: dict, suppressed: list[dict[str, object]]
) -> list[dict[str, object]]:
    out = _windows_of_teams(conn, groups, suppressed)
    out += places(conn, groups)
    out.append(answers.row(Feature.reference, _dump(reference.build(conn))))
    return out


# the features of each team and window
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
    return out


# the map views of each place; per team and window its counter spots, and per pair the ones the
# opponent cast near (a pair with none near stores nothing)
def places(conn: Connection, groups: dict) -> list[dict[str, object]]:
    ids = rows.team_ids(conn)
    names = {tid: team for team, tid in ids.items() if team in groups}
    out = []
    places = sorted(
        (window, m, team)
        for team, by_window in groups.items()
        for window, kept_maps in by_window
        for m in kept_maps
    )
    base: dict[tuple[str, str], list[Counter]] = defaultdict(list)
    pairs: dict[tuple[str, str, str], list[Counter]] = defaultdict(list)
    for (window, m), here in groupby(places, key=lambda p: p[:2]):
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


# catalog_windows rows: each team's kept maps in each window it has any
def _windows(conn: Connection) -> list[tuple]:
    played: dict[tuple[str, str], set[str]] = defaultdict(set)
    for k in keep.windows(conn):
        played[k.team, k.window].add(k.game)
    return [(team, window, len(found)) for (team, window), found in sorted(played.items())]
