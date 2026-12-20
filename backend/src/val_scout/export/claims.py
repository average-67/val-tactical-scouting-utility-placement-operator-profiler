# Compare request-time sheets with sheets composed from a build database recount.
# Opponent near casts (export/near.py) are not recounted; counter spot, ability and `hit` are.

from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.windows import ALL
from val_scout.dao.answers import AnswerDao, AnswerSnapshot
from val_scout.export import kept_rows
from val_scout.export.leak.payload import Finding
from val_scout.export.passes import REQUEST_FIELDS
from val_scout.schemas.enums import Feature
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.maps import UtilityLayer
from val_scout.schemas.matchup import CountersOut
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.operator_timing import OperatorTimingOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.review import StoredReview
from val_scout.schemas.veto import VetoOut
from val_scout.services import habits, matchup, overview, rows, sheet
from val_scout.services.operator import holds as operator
from val_scout.services.spots import build as spots
from val_scout.services.spots import picks
from val_scout.services.veto import history as veto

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
    Feature.operator_timing,
    Feature.maps_utility,
    Feature.review,
)


@dataclass
class Recount:
    veto: VetoOut | None
    operator: OperatorOut | None
    pool: list[str]
    maps: dict[str, tuple[HabitsOut, SpotsOut | None]]
    counters: dict[str, list[Counter]]


type Settled = dict[tuple[str, str, str, str], dict]  # (team, window, feature, map) -> answer


# The answers as the export publishes them, as `export/passes.py` dumps them.
def settled(
    conn: Connection,
    ids: dict[str, str],
    only: set[str] | None = None,
) -> Settled:
    played: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    for k in kept_rows.windows(conn):
        played[k.team][k.window].add(k.map)
    out: Settled = {}
    for team, by_window in played.items():
        if only is not None and team not in only:
            continue
        for window, maps in by_window.items():
            for feature, m, model in (
                (Feature.veto, "", veto.build(conn, ids[team], window)),
                (Feature.overview, "", overview.build(conn, ids[team], window)),
                *(
                    (Feature.operator, m, operator.build(conn, ids[team], window, m or None))
                    for m in ("", *sorted(maps))
                ),
            ):
                if model is not None:
                    out[team, window, feature, m] = _dump(model)
            for m in ("", *maps):
                model = habits.build(conn, ids[team], window, m or None)
                out[team, window, Feature.habits, m] = _dump(model)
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


def _dump(model: BaseModel) -> dict:
    return model.model_dump(mode="json", exclude=REQUEST_FIELDS)


# as stored: without the fields a request adds
def _shown[T: BaseModel](model: T | None) -> T | None:
    return None if model is None else type(model).model_validate(_dump(model))


# Count map by map so `spots.map_places` reads each map's casts once.
def recount(
    conn: Connection,
    window: str,
    teams: list[str],
    shown: Settled,
) -> dict[str, Recount]:
    ids = rows.team_ids(conn)
    found = {t: r for t in teams if (r := _start(shown, t, window)) is not None}
    habit_maps: dict[str, dict[str, dict]] = {t: {} for t in found}
    for (t, w, f, m), b in shown.items():
        if t in habit_maps and (w, f) == (window, Feature.habits):
            habit_maps[t][m] = b
    for m in sorted({m for r in found.values() for m in r.pool}):
        for team, r in found.items():
            if m not in r.pool:
                continue
            r.maps[m] = (
                HabitsOut.model_validate(habit_maps[team][m]),
                _shown(spots.build(conn, ids[team], window, m)),
            )
            located = spots.located(conn, ids[team], window, m)
            spots_here = picks.counter_spots(located[1]) if located else []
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

    paired = matchup.from_answers(get, team, opponent)
    if paired is None:
        return []
    stored_overview = OverviewOut.model_validate(get(Feature.overview, team, None))
    review = answers.get(Feature.review, team=team, window=ALL)
    stored_review = StoredReview.model_validate(review) if review else None
    stored = sheet.from_answers(
        answers.page(team, window).get, stored_overview, paired.counters, stored_review
    )
    # the timing, layers and review are not recounted: the stored ones go in both
    extra = sheet.Stored(stored_overview, review=stored_review)
    for m in fresh.maps:
        if found := answers.get(Feature.operator_timing, team=team, window=window, map=m):
            extra.timing[m] = OperatorTimingOut.model_validate(found)
        if found := answers.get(Feature.maps_utility, team=team, window=window, map=m):
            extra.layers[m] = UtilityLayer.model_validate(found)
    expected = sheet.compose(fresh.maps, fresh.veto, fresh.operator, paired.counters, extra)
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


# The share of each team over n shares (team id -> share): every sheet and counter claim is about
# one team and reads only that team's recount, so the shares check what one check finds, team by
# team.
# how many shares the checks run in: a share costs memory in proportion to its teams, so there are
# more shares than workers and they run a few at a time
def shares(workers: int) -> int:
    return max(workers, 8)


def share_index(ids: dict[str, str], n: int) -> dict[str, int]:
    return {ids[team]: i % n for i, team in enumerate(sorted(ids))}


def share_teams(ids: dict[str, str], share: tuple[int, int]) -> set[str]:
    k, n = share
    return {team for i, team in enumerate(sorted(ids)) if i % n == k}


# `conn`: the export's open build connection, so the recount reuses the counts the export already
# cached (the spot search above all) instead of repeating them; the comparison is unchanged
def check(
    app: Engine,
    build: Engine,
    conn: Connection | None = None,
    share: tuple[int, int] = (0, 1),
) -> list[Finding]:
    if conn is None:
        with build.connect() as fresh:
            return check(app, build, fresh, share)
    dao = AnswerDao(app)
    answers = dao.snapshot(READ, packed=True)
    windows: dict[str, list[str]] = {}
    for team, window, _, _ in dao.of(Feature.overview):
        windows.setdefault(window, []).append(team)
    out = []
    ids = rows.team_ids(conn)
    mine = share_teams(ids, share)
    base = {(t, w): CountersOut.model_validate(p) for t, w, _, p in dao.of(Feature.counters, mine)}
    pairs = defaultdict(list)
    for team, window, opponent, payload in dao.of(Feature.matchup, mine):
        pairs[team, window].append((opponent, CountersOut.model_validate(payload)))
    everything = settled(conn, ids, mine)
    for window, teams in sorted(windows.items()):
        found = recount(conn, window, [t for t in teams if t in mine], everything)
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
