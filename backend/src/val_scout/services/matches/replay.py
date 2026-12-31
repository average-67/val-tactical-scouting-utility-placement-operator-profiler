from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import VetoWho
from val_scout.schemas.matches.replay import ReplayMap, ReplayOut, ReplayStep

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.schemas.checks.evaluation import AgentsRecord, ReplayRecord

DATE_LENGTH = 10


def _flip(who: VetoWho) -> VetoWho:
    return {VetoWho.team: VetoWho.opponent, VetoWho.opponent: VetoWho.team}.get(who, who)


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
        date=first.key[:DATE_LENGTH],
        opponent=first.opponent if ours else first.team,
        hit=Share(count=hits, total=scored),
        steps=steps,
    )


def _maps(found: list[AgentsRecord]) -> list[ReplayMap]:
    return [
        ReplayMap(game_number=m.game_number, map=m.map, agents=m.agents, last=m.last)
        for m in sorted(found, key=lambda m: m.game_number)
    ]


class Replays:
    def __init__(
        self, records: Iterable[ReplayRecord] = (), agents: Iterable[AgentsRecord] = ()
    ) -> None:
        by_series: dict[str, list[ReplayRecord]] = defaultdict(list)
        for r in records:
            by_series[r.key].append(r)
        self._found: dict[tuple[str, str], ReplayOut] = {}
        for key, steps in by_series.items():
            self._found[steps[0].team, key] = _series(steps, ours=True)
            self._found[steps[0].opponent, key] = _series(steps, ours=False)
        maps: dict[tuple[str, str], list[AgentsRecord]] = defaultdict(list)
        for m in agents:
            maps[m.team, m.key].append(m)
        for (team, key), played in maps.items():
            replay = self._found.get((team, key)) or ReplayOut(
                key=key,
                date=key[:DATE_LENGTH],
                opponent=played[0].opponent,
                hit=Share(count=0, total=0),
                steps=[],
            )
            self._found[team, key] = replay.model_copy(update={"maps": _maps(played)})

    @property
    def keys(self) -> frozenset[tuple[str, str]]:
        return frozenset(self._found)

    def find(self, team: str, key: str) -> ReplayOut | None:
        return self._found.get((team, key))
