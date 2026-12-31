from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.core.rules import AGENTS_FROM, NEXT_AGENT_TEST, NEXT_FIVE_TEST
from val_scout.dao.reads.games import games_by_id, handles
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.accuracy import AgentsByLast
from val_scout.schemas.checks.evaluation import AgentsRecord
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.matches.replay import ReplayAgent
from val_scout.services.matches.history import series_keys
from val_scout.services.players import next_agents

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import FeatureNote
    from val_scout.schemas.common import LastTime
    from val_scout.services.players.next_agents import Lineup

LABELS = {
    NEXT_AGENT_TEST: "each player's agent on a map, from the team's last five there (the players "
    "known, no agent known), against the agent the player took most on the map before; players "
    "who played it before, on maps the team played before, the interval resamples series (picks, "
    "maps)",
    NEXT_FIVE_TEST: "the whole five agents of a team on a map, the same call, against its most "
    "played five there; maps the team played before, the interval resamples series (maps)",
}


class Trial(NamedTuple):
    lineup: Lineup
    five: dict[int, str]
    most: dict[int, str]
    most_five: list[str]
    names: list[tuple[int, list[str]]]
    seconds: dict[int, str | None]
    last: LastTime


def trials(found: Iterable[Lineup], names: Mapping[int, str]) -> list[Trial]:
    out = []
    for one, book in next_agents.walk(found):
        five = book.call(one.team, one.agents, one.map)
        last = book.last_time(one, one.map)
        if not five or not last:
            continue
        gone: list[str] = []
        asked = []
        for p in sorted(one.agents, key=lambda who: (names.get(who, "").lower(), who)):
            asked.append((p, book.names(p, one.map, five[p], gone)))
            gone.append(one.agents[p])
        most = {p: ranked(book.on[p, one.map])[0][0] for p in one.agents if book.on[p, one.map]}
        fives = ranked(book.fives[one.team, one.map])
        seconds = {p: next(iter(book.names(p, one.map, a, [])[1:]), None) for p, a in five.items()}
        out.append(Trial(one, five, most, fives[0][0].split(), asked, seconds, last))
    return out


def scores(found: Iterable[Trial]) -> dict[str, dict[int, list[int]]]:
    out: dict[str, dict[int, list[int]]] = {
        key: defaultdict(lambda: [0, 0, 0, 0]) for key in LABELS
    }
    for t in found:
        took = t.lineup.agents
        whole = sorted(took.values())
        tries = [
            *((NEXT_AGENT_TEST, t.five[p] == took[p], a == took[p]) for p, a in t.most.items()),
            (NEXT_FIVE_TEST, sorted(t.five.values()) == whole, t.most_five == whole),
        ]
        for key, ours, guess in tries:
            row = out[key][t.lineup.series]
            row[0] += ours
            row[1] += 1
            row[2] += guess
            row[3] += 1
    return out


def notes(found: Iterable[Trial]) -> list[FeatureNote]:
    late = [t for t in found if t.lineup.at >= AGENTS_FROM]
    counted, maps = scores(late), len({t.lineup.game for t in late})
    return settle(
        [
            feature_note(
                repeat_note(HabitTest.share_gain, share_gain(counted[key]), teams=0, maps=maps),
                key,
                label,
            )
            for key, label in LABELS.items()
        ]
    )


def by_last(found: Iterable[Trial]) -> list[AgentsByLast]:
    counted: dict[tuple[bool, bool], list[int]] = {}
    for t in found:
        if t.lineup.at < AGENTS_FROM or t.last.won is None:
            continue
        row = counted.setdefault((t.last.recent, t.last.won), [0, 0, 0])
        for p, agent in t.lineup.agents.items():
            row[0] += t.five[p] == agent
            row[1] += agent in {t.five[p], t.seconds[p]}
            row[2] += 1
    return [
        AgentsByLast(
            recent=recent,
            won=won,
            first=Share(count=first, total=n),
            two=Share(count=two, total=n),
        )
        for (recent, won), (first, two, n) in sorted(counted.items(), reverse=True)
    ]


def replayed(t: Trial, names: Mapping[int, str]) -> list[ReplayAgent]:
    return [
        ReplayAgent(
            player=names[p],
            shown=shown,
            played=t.lineup.agents[p],
            hit=shown[:1] == [t.lineup.agents[p]],
        )
        for p, shown in t.names
    ]


class Holdout(NamedTuple):
    notes: list[FeatureNote]
    records: list[AgentsRecord]
    by_last: list[AgentsByLast]


class NextAgents(Study[Holdout]):
    name = "next_agents"

    def run(self, store: Store) -> Holdout:
        names, keys = handles(store), series_keys(store)
        found = trials(next_agents.lineups(store), names)
        records = [
            AgentsRecord(
                key=keys[one.series],
                team=one.team,
                opponent=games_by_id(store)[one.game].opponent(one.team),
                game_number=one.number,
                map=one.map,
                agents=replayed(t, names),
                last=t.last,
            )
            for t in found
            for one in (t.lineup,)
            if one.series in keys and names.keys() >= one.agents.keys()
        ]
        return Holdout(notes(found), records, by_last(found))
