# The claim check of `val-scout export`, after the leak scan: every number on every sheet is
# counted again from the build database and must equal the stored one. A sheet is composed at
# request time from stored answers (services/sheet.py), so each team and opponent pair in a window
# is composed here by the same code, and set against a sheet composed from answers counted anew.
# Not counted anew: the opponent's near casts of a counter (export/near.py); its spot, ability and
# `hit` are.

from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.dao.answers import AnswerDao
from val_scout.export import keep
from val_scout.export.check import Finding
from val_scout.export.remainder import published, published_habits
from val_scout.schemas.enums import Feature
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.matchup import CountersOut
from val_scout.schemas.overview import OverviewOut
from val_scout.services import habits, matchup, operator, overview, rows, sheet, spots, veto

if TYPE_CHECKING:
    from pydantic import BaseModel
    from sqlalchemy import Connection, Engine

    from val_scout.schemas.matchup import Counter
    from val_scout.schemas.operator import OperatorOut
    from val_scout.schemas.spots import SpotsOut
    from val_scout.schemas.veto import VetoOut

RULE = "claim_mismatch"


# a team's sheet sources in one window, counted from the build database
@dataclass
class Recount:
    veto: VetoOut | None
    operator: OperatorOut | None
    pool: list[str]
    maps: dict[str, tuple[HabitsOut, SpotsOut | None]]
    counters: dict[str, list[Counter]]


# a recounted answer as the export publishes it (rates over one game hidden)
def _shown[T: BaseModel](model: T | None) -> T | None:
    return None if model is None else type(model).model_validate(published(model))


def _start(conn: Connection, tid: str, window: str) -> Recount | None:
    found = _shown(overview.build(conn, tid, window))
    if found is None:
        return None
    vetoed = _shown(veto.build(conn, tid, window))
    shown = _shown(operator.build(conn, tid, window))
    return Recount(vetoed, shown, sheet.pool(found, vetoed), {}, {})


# every team of the window, map by map: a map's casts are read once (`spots.place` keeps one place)
def recount(
    conn: Connection, ids: dict[str, str], window: str, teams: list[str]
) -> dict[str, Recount]:
    found = {t: r for t in teams if (r := _start(conn, ids[t], window)) is not None}
    kept = defaultdict(set)
    for k in keep.windows(conn):
        if k.window == window:
            kept[k.team].add(k.map)
    # the habits of a window are settled across its maps, so all of them are counted
    shown = {
        t: published_habits(
            {m: habits.build(conn, ids[t], window, m or None) for m in ("", *kept[t])}
        )
        for t in found
    }
    for m in sorted({m for r in found.values() for m in r.pool}):
        for team, r in found.items():
            if m not in r.pool:
                continue
            r.maps[m] = (
                HabitsOut.model_validate(shown[team][m]),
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


# One sheet of each team and window is composed by the request code and set against one composed
# from the recount; the rest of a sheet does not depend on the opponent, only its counters do.
def _sheet(
    answers: AnswerDao, window: str, team: str, opponent: str, fresh: Recount
) -> list[Finding]:
    def get(feature: Feature, who: str, other: str | None) -> object:
        return answers.get(feature, team=who, window=window, opponent=other)

    def read(feature: Feature, map_name: str | None) -> object:
        return answers.get(feature, team=team, window=window, map=map_name)

    paired = matchup.from_answers(get, team, opponent)
    if paired is None:
        return []
    stored_overview = OverviewOut.model_validate(get(Feature.overview, team, None))
    stored = sheet.from_answers(read, stored_overview, paired)
    expected = sheet.compose(fresh.maps, fresh.veto, fresh.operator, paired)
    here = f"{team}/{window}/{opponent}"
    out = [
        Finding("sheet", f"{here}/{a.map}", RULE)
        for a, b in zip(stored.maps, expected.maps, strict=False)
        if a != b
    ]
    if len(stored.maps) != len(expected.maps):
        out.append(Finding("sheet", here, RULE))
    return out


# the counters a sheet shows (the team's counter spots, each with the opponent's casts) must have
# the recounted spots and `hit`
def _counters(shown: list[Counter], fresh: Recount) -> bool:
    on_sheet = [c for c in shown if c.map in fresh.pool]
    return _claims(on_sheet) == _claims([c for cs in fresh.counters.values() for c in cs])


def check(app: Engine, build: Engine) -> list[Finding]:
    answers = AnswerDao(app)
    windows: dict[str, list[str]] = {}
    for team, window, _, _ in answers.of(Feature.overview):
        windows.setdefault(window, []).append(team)
    base = {(t, w): CountersOut.model_validate(p) for t, w, _, p in answers.of(Feature.counters)}
    pairs = defaultdict(list)
    for team, window, opponent, payload in answers.of(Feature.matchup):
        pairs[team, window].append((opponent, CountersOut.model_validate(payload)))
    out = []
    with build.connect() as conn:
        ids = rows.team_ids(conn)
        for window, teams in sorted(windows.items()):
            found = recount(conn, ids, window, teams)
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
