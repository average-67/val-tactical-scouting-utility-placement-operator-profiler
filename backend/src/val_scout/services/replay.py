from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.schemas.enums import VetoWho
from val_scout.schemas.replay import ReplayMap, ReplayOut, ReplayStep, StoredReplay

if TYPE_CHECKING:
    from val_scout.schemas.evaluation import AgentsRecord, ReplayRecord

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
# scored once per series, so the opponent's replay is the same steps seen from the other side;
# the agents are each team's own, with or without a recorded veto
def build(records: list[ReplayRecord], agents: list[AgentsRecord]) -> dict[str, StoredReplay]:
    by_series: dict[str, list[ReplayRecord]] = defaultdict(list)
    for r in records:
        by_series[r.key].append(r)
    found: dict[tuple[str, str], ReplayOut] = {}
    for steps in by_series.values():
        found[steps[0].team, steps[0].key] = _series(steps, ours=True)
        found[steps[0].opponent, steps[0].key] = _series(steps, ours=False)
    maps: dict[tuple[str, str], list[AgentsRecord]] = defaultdict(list)
    for m in agents:
        maps[m.team, m.key].append(m)
    for at, played in maps.items():
        replay = found.get(at) or ReplayOut(
            key=at[1],
            date=_date(at[1]),
            opponent=played[0].opponent,
            hit=Share(count=0, total=0),
            steps=[],
        )
        shown = [
            ReplayMap(game_number=m.game_number, map=m.map, agents=m.agents, last=m.last)
            for m in sorted(played, key=lambda m: m.game_number)
        ]
        found[at] = replay.model_copy(update={"maps": shown})
    out: dict[str, list[ReplayOut]] = defaultdict(list)
    for (team, _), one in found.items():
        out[team].append(one)
    return {team: StoredReplay(series=series) for team, series in out.items()}


# (team slug, series key) of every replay
def keys(replays: dict[str, StoredReplay]) -> frozenset[tuple[str, str]]:
    return frozenset((team, r.key) for team, stored in replays.items() for r in stored.series)
