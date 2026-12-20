from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Evidence, Rate
from val_scout.evaluate.bootstrap import resampled
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.evaluation import FeatureNote

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping
    from datetime import datetime


class Game(NamedTuple):
    game: str
    series: str
    event: str | None
    at: datetime
    team: str
    group: str
    n: int
    parts: Mapping[str, int]


class Tally:
    def __init__(self) -> None:
        self.n: dict[tuple, int] = defaultdict(int)
        self.x: dict[tuple, int] = defaultdict(int)

    def add(self, g: Game, *, by_team: bool) -> None:
        head = (g.team, g.group) if by_team else (g.group,)
        self.n[head] += g.n
        for line, x in g.parts.items():
            self.x[*head, line] += x


def _flagged(history: Tally, team: str, group: str, share: float, least: int) -> list[str]:
    n = history.n[team, group]
    if n < least:
        return []
    return sorted(
        key[2] for key, x in history.x.items() if key[:2] == (team, group) and x / n >= share
    )


def later_use(games: Iterable[Game], share: float, least: int, key: str, label: str) -> FeatureNote:
    ordered = sorted(games, key=lambda o: (o.at, o.game, o.team, o.group))
    by_event: dict[str | None, list[Game]] = defaultdict(list)
    for g in ordered:
        by_event[g.event].append(g)
    cuts = sorted(((e[0].at, str(ev)), ev) for ev, e in by_event.items())
    history = Tally()
    seen = 0
    scores: dict[str, tuple[int, int, float]] = defaultdict(lambda: (0, 0, 0.0))
    units: set[tuple[str, str, str]] = set()
    for (cut, _), event in cuts:
        while seen < len(ordered) and ordered[seen].at < cut:
            history.add(ordered[seen], by_team=True)
            seen += 1
        league, own = Tally(), Tally()
        for g in by_event[event]:
            league.add(g, by_team=False)
            own.add(g, by_team=True)
        for g in by_event[event]:
            others = league.n[g.group,] - own.n[g.team, g.group]
            for line in _flagged(history, g.team, g.group, share, least):
                if others <= 0:
                    continue
                rate = (league.x[g.group, line] - own.x[g.team, g.group, line]) / others
                x, n, expected = scores[g.series]
                scores[g.series] = (x + g.parts.get(line, 0), n + g.n, expected + g.n * rate)
                units.add((g.team, g.group, line))

    def gain(found: list[tuple[int, int, float]]) -> float:
        return (sum(w for w, _, _ in found) - sum(e for *_, e in found)) / sum(
            k for _, k, _ in found
        )

    result = resampled(scores, gain) if scores else None
    x = sum(s[0] for s in scores.values())
    n = sum(s[1] for s in scores.values())
    return FeatureNote(
        key=key,
        label=label,
        statistic=HabitTest.share_gain,
        maps=0,
        teams=len(units),
        value=result.value if result else None,
        low=result.low if result else None,
        high=result.high if result else None,
        baseline=None,
        p=result.p if result else None,
        evidence=Evidence.untested,
        hit=Rate(x=x, n=n, unit=Unit.rounds) if n else None,
        league=Rate(x=round(sum(s[2] for s in scores.values())), n=n, unit=Unit.rounds)
        if n
        else None,
    )
