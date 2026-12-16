import itertools
import statistics
from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Evidence
from val_scout.core.rules import TRAIT_LEAST_ROUNDS, TRAIT_SURVIVED_TEST
from val_scout.evaluate.bootstrap import resampled
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.reference import FeatureNote

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

GROUP_LEAST = 6  # players with the same main agent in an event before it is demeaned
LABEL = (
    "survived per round, player at his next event, beyond his team's round win share, "
    "demeaned within main agent and event, latest season (pairs of consecutive events)"
)


class PlayerEvent(NamedTuple):
    player: str
    event: str | None
    agent: str
    at: datetime
    rounds: int
    died: int
    won: int


class Pair(NamedTuple):
    before: float
    after: float


def _spearman(pairs: list[Pair]) -> float | None:
    if len(pairs) < 3:  # noqa: PLR2004 - two points always rank +1 or -1
        return None
    try:
        return statistics.correlation(
            [p.before for p in pairs], [p.after for p in pairs], method="ranked"
        )
    except statistics.StatisticsError:
        return None


def _merged(found: Iterable[PlayerEvent]) -> dict[tuple[str, str | None], dict]:
    out: dict[tuple[str, str | None], dict] = {}
    for r in found:
        cell = out.setdefault(
            (r.player, r.event),
            {"at": r.at, "rounds": 0, "died": 0, "won": 0, "agents": defaultdict(int)},
        )
        cell["at"] = min(cell["at"], r.at)
        cell["rounds"] += r.rounds
        cell["died"] += r.died
        cell["won"] += r.won
        cell["agents"][r.agent] += r.rounds
    return out


def residuals(found: Iterable[PlayerEvent]) -> dict[tuple[str, str | None], tuple[datetime, float]]:
    groups: dict[tuple[str, str | None], list[tuple[str, float, float, datetime]]] = defaultdict(
        list
    )
    for (player, event), c in sorted(_merged(found).items(), key=lambda i: (i[0][0], str(i[0][1]))):
        if c["rounds"] < TRAIT_LEAST_ROUNDS:
            continue
        agent = min(c["agents"], key=lambda a: (-c["agents"][a], a))
        survived = (c["rounds"] - c["died"]) / c["rounds"]
        groups[agent, event].append((player, survived, c["won"] / c["rounds"], c["at"]))
    out: dict[tuple[str, str | None], tuple[datetime, float]] = {}
    for (_, event), members in groups.items():
        if len(members) < GROUP_LEAST:
            continue
        mean_v = statistics.fmean(v for _, v, _, _ in members)
        mean_w = statistics.fmean(w for _, _, w, _ in members)
        spread = sum((w - mean_w) ** 2 for _, _, w, _ in members)
        slope = (
            sum((w - mean_w) * (v - mean_v) for _, v, w, _ in members) / spread if spread else 0.0
        )
        for player, v, w, at in members:
            out[player, event] = (at, (v - mean_v) - slope * (w - mean_w))
    return out


def test(found: Iterable[PlayerEvent]) -> FeatureNote:
    by_player: dict[str, list[tuple[datetime, float]]] = defaultdict(list)
    for (player, _), (at, value) in residuals(found).items():
        by_player[player].append((at, value))
    pairs: dict[str, list[Pair]] = {}
    latest = max((at.year for found_ in by_player.values() for at, _ in found_), default=None)
    for player, events in by_player.items():
        events.sort(key=lambda e: e[0])
        scored = [Pair(a[1], b[1]) for a, b in itertools.pairwise(events) if b[0].year == latest]
        if scored:
            pairs[player] = scored
    result = resampled(pairs, lambda groups: _spearman([p for g in groups for p in g]))
    n = sum(len(v) for v in pairs.values())
    return FeatureNote(
        key=TRAIT_SURVIVED_TEST,
        label=LABEL,
        statistic=HabitTest.correlation,
        maps=n,
        teams=len(pairs),
        value=result.value if pairs else None,
        low=result.low if pairs else None,
        high=result.high if pairs else None,
        baseline=None,
        p=result.p if pairs else None,
        evidence=Evidence.untested,
    )
