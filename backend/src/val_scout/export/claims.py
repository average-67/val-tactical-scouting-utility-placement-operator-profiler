# Compare request-time sheets with sheets composed from a build database recount.
# Opponent near casts (export/near.py) are not recounted; counter spot, ability and `hit` are.

from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.dao.answers import AnswerDao, AnswerSnapshot
from val_scout.export import keep
from val_scout.export.check import Finding, Kept
from val_scout.export.remainder import (
    published,
    published_habits,
    settle_cells,
    window_tree,
)
from val_scout.schemas.enums import Feature
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.matchup import CountersOut
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.veto import VetoOut
from val_scout.services import habits, matchup, operator, overview, rows, sheet, spots, veto

if TYPE_CHECKING:
    from pydantic import BaseModel
    from sqlalchemy import Connection, Engine

    from val_scout.schemas.matchup import Counter
    from val_scout.schemas.spots import SpotsOut

RULE = "claim_mismatch"
# the answers the sheet is composed from
READ = (
    Feature.veto,
    Feature.operator,
    Feature.overview,
    Feature.habits,
    Feature.spots,
    Feature.counters,
    Feature.matchup,
)


@dataclass
class Recount:
    veto: VetoOut | None
    operator: OperatorOut | None
    pool: list[str]
    maps: dict[str, tuple[HabitsOut, SpotsOut | None]]
    counters: dict[str, list[Counter]]


type Settled = dict[tuple[str, str, str, str], dict]  # (team, window, feature, map) -> answer


# The answers as the export publishes them: hidden by the one-game rule, then settled across
# maps (habits) and across windows, as `export/build.py` does.
def settled(conn: Connection, ids: dict[str, str]) -> Settled:
    kept = Kept.of(conn)
    played: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    for k in keep.windows(conn):
        played[k.team][k.window].add(k.map)
    out: Settled = {}
    for team, by_window in played.items():
        group: dict[str, dict[tuple[str, str], dict]] = defaultdict(dict)
        for window, maps in by_window.items():
            for feature, m, model in (
                (Feature.veto, "", veto.build(conn, ids[team], window)),
                (Feature.overview, "", overview.build(conn, ids[team], window)),
                *(
                    (Feature.operator, m, operator.build(conn, ids[team], window, m or None))
                    for m in ("", *sorted(maps))
                ),
            ):
                if model is not None and isinstance(body := published(model), dict):
                    group[feature][window, m] = body
            found = {m: habits.build(conn, ids[team], window, m or None) for m in ("", *maps)}
            for m, body in published_habits(found).items():
                group[Feature.habits][window, m] = body
        tree = window_tree(team, kept.window_kinds, kept.season_events, kept.members)
        for feature, bodies in group.items():
            settle_cells(feature, tree, bodies)
            out |= {(team, w, feature, m): body for (w, m), body in bodies.items()}
    return out


def _start(shown: Settled, team: str, window: str) -> Recount | None:
    def get[T: BaseModel](feature: Feature, model: type[T]) -> T | None:
        body = shown.get((team, window, feature, ""))
        return None if body is None else model.model_validate(body)

    found = get(Feature.overview, OverviewOut)
    if found is None:
        return None
    vetoed = get(Feature.veto, VetoOut)
    return Recount(vetoed, get(Feature.operator, OperatorOut), sheet.pool(found, vetoed), {}, {})


# Match export privacy rules: hide rates with n = 1, whatever their unit.
def _shown[T: BaseModel](model: T | None) -> T | None:
    return None if model is None else type(model).model_validate(published(model))


# Count map by map so `spots.map_places` reads each map's casts once.
def recount(
    conn: Connection, ids: dict[str, str], window: str, teams: list[str], shown: Settled
) -> dict[str, Recount]:
    found = {t: r for t in teams if (r := _start(shown, t, window)) is not None}
    kept = defaultdict(set)
    for k in keep.windows(conn):
        if k.window == window:
            kept[k.team].add(k.map)
    habit_maps = {
        t: {m: b for (tt, w, f, m), b in shown.items() if (tt, w, f) == (t, window, Feature.habits)}
        for t in found
    }
    for m in sorted({m for r in found.values() for m in r.pool}):
        for team, r in found.items():
            if m not in r.pool:
                continue
            r.maps[m] = (
                HabitsOut.model_validate(habit_maps[team][m]),
                _shown(spots.build(conn, ids[team], window, m)),
            )
            located = spots.located(conn, ids[team], window, m)
            spots_here = matchup.counter_spots(located[1]) if located else []
            r.counters[m] = matchup.counters(m, spots_here, None)
    for r in found.values():  # the sheet lists its maps in pool order, most played first
        r.maps = {m: r.maps[m] for m in r.pool if m in r.maps}
    return found


def _claims(counters: list[Counter]) -> list[tuple]:
    return [(c.map, c.spot_cell, c.ability, c.hit.model_dump()) for c in counters]


# Only counters depend on the opponent, so one sheet comparison suffices per team and window.
def _sheet(
    answers: AnswerSnapshot, window: str, team: str, opponent: str, fresh: Recount
) -> list[Finding]:
    def get(feature: Feature, who: str, other: str | None) -> object:
        return answers.get(feature, team=who, window=window, opponent=other)

    def read(feature: Feature, map_name: str | None) -> object:
        return answers.get(feature, team=team, window=window, map=map_name)

    paired = matchup.from_answers(get, team, opponent)
    if paired is None:
        return []
    stored_overview = OverviewOut.model_validate(get(Feature.overview, team, None))
    stored = sheet.from_answers(read, stored_overview, paired.counters)
    expected = sheet.compose(fresh.maps, fresh.veto, fresh.operator, paired.counters)
    here = f"{team}/{window}/{opponent}"
    out = [
        Finding("sheet", f"{here}/{a.map}", RULE)
        for a, b in zip(stored.maps, expected.maps, strict=False)
        if a != b
    ]
    if len(stored.maps) != len(expected.maps):
        out.append(Finding("sheet", here, RULE))
    return out


def _counters(shown: list[Counter], fresh: Recount) -> bool:
    on_sheet = [c for c in shown if c.map in fresh.pool]
    return _claims(on_sheet) == _claims([c for cs in fresh.counters.values() for c in cs])


# `conn`: the export's open build connection, so the recount reuses the counts the export already
# cached (the spot search above all) instead of repeating them; the comparison is unchanged
def check(app: Engine, build: Engine, conn: Connection | None = None) -> list[Finding]:
    if conn is None:
        with build.connect() as fresh:
            return check(app, build, fresh)
    dao = AnswerDao(app)
    answers = dao.snapshot(READ)
    windows: dict[str, list[str]] = {}
    for team, window, _, _ in dao.of(Feature.overview):
        windows.setdefault(window, []).append(team)
    base = {(t, w): CountersOut.model_validate(p) for t, w, _, p in dao.of(Feature.counters)}
    pairs = defaultdict(list)
    for team, window, opponent, payload in dao.of(Feature.matchup):
        pairs[team, window].append((opponent, CountersOut.model_validate(payload)))
    out = []
    ids = rows.team_ids(conn)
    everything = settled(conn, ids)
    for window, teams in sorted(windows.items()):
        found = recount(conn, ids, window, teams, everything)
        for team, fresh in found.items():
            others = [t for t in teams if t != team]
            if not others:
                continue
            out += _sheet(answers, window, team, others[0], fresh)
            stored = base.get((team, window))
            shown = {"": matchup.with_near(stored, None)}
            shown |= {o: matchup.with_near(stored, pair) for o, pair in pairs[team, window]}
            out += [
                Finding("sheet", f"{team}/{window}/{o}", RULE)
                for o, got in shown.items()
                if not _counters(got, fresh)
            ]
    return out
