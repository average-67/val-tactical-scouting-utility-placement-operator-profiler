from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.schemas.enums import VetoWho
from val_scout.schemas.replay import ReplayOut, ReplayStep, StoredReplay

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
        hit = r.shown[0] in r.played if r.shown else None
        scored += hit is not None
        hits += bool(hit)
        steps.append(
            ReplayStep(
                step=r.step,
                who=r.who if ours else _flip(r.who),
                kind=r.action,
                shown=r.shown,
                played=r.played,
                verdict=r.verdict,
                hit=hit,
                running=Share(count=hits, total=scored),
            )
        )
    return ReplayOut(
        key=first.key,
        date=_date(first.key),
        opponent=first.opponent if ours else first.team,
        hit=Share(count=hits, total=scored),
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
