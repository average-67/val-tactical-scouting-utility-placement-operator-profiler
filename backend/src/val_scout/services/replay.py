from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.enums import Unit, VetoWho
from val_scout.schemas.replay import (
    ReplayEntry,
    ReplayIndexOut,
    ReplayOut,
    ReplayStep,
    StoredReplay,
)

if TYPE_CHECKING:
    from val_scout.schemas.evaluation import ReplayRecord

DATE_LENGTH = 10  # YYYY-MM-DD, the start of a series key


def _flip(who: VetoWho) -> VetoWho:
    return {VetoWho.team: VetoWho.opponent, VetoWho.opponent: VetoWho.team}.get(who, who)


def _date(key: str) -> str:
    day = key[:DATE_LENGTH]
    return day if day[:4].isdigit() else ""


def _series(records: list[ReplayRecord], *, ours: bool) -> ReplayOut:
    first = records[0]
    hits = scored = 0
    steps = []
    for r in sorted(records, key=lambda s: s.step):
        hit = None if r.shown is None else r.shown in r.played
        scored += hit is not None
        hits += bool(hit)
        steps.append(
            ReplayStep(
                step=r.step,
                who=r.who if ours else _flip(r.who),
                kind=r.action,
                shown=[] if r.shown is None else [r.shown],
                played=r.played,
                verdict=r.verdict,
                hit=hit,
                running=Rate(x=hits, n=scored, unit=Unit.steps),
            )
        )
    return ReplayOut(
        evidence=Evidence.history,
        key=first.key,
        date=_date(first.key),
        opponent=first.opponent if ours else first.team,
        hit=Rate(x=hits, n=scored, unit=Unit.steps),
        steps=steps,
    )


# team slug -> its series replays, from the scored steps `val-scout evaluate` kept; the plan is
# scored once per series, so the opponent's replay is the same steps seen from the other side
def build(records: list[ReplayRecord]) -> dict[str, StoredReplay]:
    by_series: dict[str, list[ReplayRecord]] = defaultdict(list)
    for r in records:
        by_series[r.key].append(r)
    out: dict[str, list[ReplayOut]] = defaultdict(list)
    for found in by_series.values():
        out[found[0].team].append(_series(found, ours=True))
        out[found[0].opponent].append(_series(found, ours=False))
    return {team: StoredReplay(series=series) for team, series in out.items()}


def keys(records: list[ReplayRecord]) -> frozenset[str]:
    return frozenset(r.key for r in records)


def index(stored: StoredReplay) -> ReplayIndexOut:
    found = sorted(stored.series, key=lambda r: (r.date, r.key), reverse=True)
    return ReplayIndexOut(
        evidence=Evidence.history,
        matches=[
            ReplayEntry(key=r.key, date=r.date, opponent=r.opponent, hit=r.hit) for r in found
        ],
    )
