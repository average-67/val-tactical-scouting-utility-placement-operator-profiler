import itertools
import statistics
from collections import defaultdict
from datetime import timedelta
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.rules import TRAIT_LEAST_ROUNDS, TRAIT_SURVIVED_TEST
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.evaluate.bootstrap import resampled, spearman
from val_scout.evaluate.family import settle
from val_scout.evaluate.notes import feature_note, repeat_note
from val_scout.schemas.enums import HabitTest

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import FeatureNote

GROUP_LEAST = 6  # players with the same main agent in an event before it is demeaned
LABEL = (
    "survived per round, player at his next event, beyond his team's round win share, "
    "demeaned within main agent and event, latest season (pairs of consecutive events)"
)


class PlayerEvent(NamedTuple):
    player: str
    event: str | None
    agent: str
    game: str
    at: datetime
    rounds: int
    died: int
    won: int


class Pair(NamedTuple):
    before: float
    after: float


type Key = tuple[str, str | None]  # player, event


def _merged(
    found: Iterable[PlayerEvent], until: dict[Key, datetime] | None = None
) -> dict[Key, dict]:
    out: dict[Key, dict] = {}
    for r in found:
        if until and r.at >= until.get((r.player, r.event), r.at + timedelta(1)):
            continue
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


# `until`: a player's games of an event from his next event's first game on are not counted
def residuals(
    found: Iterable[PlayerEvent], until: dict[Key, datetime] | None = None
) -> dict[Key, tuple[datetime, float]]:
    groups: dict[tuple[str, str | None], list[tuple[str, float, float, datetime]]] = defaultdict(
        list
    )
    for (player, event), c in sorted(
        _merged(found, until).items(), key=lambda i: (i[0][0], str(i[0][1]))
    ):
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


# Events overlap: the games of the earlier event played after the next event began are not history
# for it, so the "before" value of a pair counts only the games before that start.
def test(found: Iterable[PlayerEvent]) -> FeatureNote:
    found = list(found)
    full = residuals(found)
    by_player: dict[str, list[tuple[datetime, str | None]]] = defaultdict(list)
    for (player, event), (at, _) in full.items():
        by_player[player].append((at, event))
    until: dict[Key, datetime] = {}
    for player, events in by_player.items():
        events.sort(key=lambda e: (e[0], str(e[1])))
        until |= {(player, a[1]): b[0] for a, b in itertools.pairwise(events)}
    cut = residuals(found, until)
    pairs: dict[str, list[Pair]] = {}
    latest = max((at.year for found_ in by_player.values() for at, _ in found_), default=None)
    for player, events in by_player.items():
        scored = [
            Pair(cut[player, a[1]][1], full[player, b[1]][1])
            for a, b in itertools.pairwise(events)
            if b[0].year == latest and (player, a[1]) in cut
        ]
        if scored:
            pairs[player] = scored
    result = resampled(pairs, lambda groups: spearman([p for g in groups for p in g]))
    note = repeat_note(
        HabitTest.correlation,
        result,
        teams=len(pairs),
        maps=sum(len(v) for v in pairs.values()),
    )
    return feature_note(note, TRAIT_SURVIVED_TEST, LABEL)


def run(conn: Connection, u: Subquery) -> list[FeatureNote]:
    return settle([test(PlayerEvent(*r) for r in evaluation_reads.player_events(conn, u))])
