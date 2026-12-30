# Every line-up is called from the days before it. The rule was chosen on the maps before
# `AGENTS_FROM`, so only those from it on are counted; the replay holds them all.

from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.core.rules import AGENTS_FROM, NEXT_AGENT_TEST, NEXT_FIVE_TEST
from val_scout.dao.build_reads import history as history_reads
from val_scout.evaluate.bootstrap import share_gain
from val_scout.evaluate.family import settle
from val_scout.evaluate.notes import feature_note, repeat_note
from val_scout.schemas.accuracy import AgentsByLast
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.evaluation import AgentsRecord
from val_scout.schemas.replay import ReplayAgent
from val_scout.services import history, next_agents, rows

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

    from sqlalchemy import Connection

    from val_scout.schemas.common import LastTime
    from val_scout.schemas.evaluation import FeatureNote
    from val_scout.services.next_agents import Lineup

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
    five: dict[str, str]  # player -> the agent called
    most: dict[str, str]  # player -> his most played agent on the map, where he has one
    most_five: list[str]
    names: list[tuple[str, list[str]]]  # player -> our names, the agents of those before known
    seconds: dict[str, str | None]  # player -> our second name, with no agent known
    last: LastTime


# maps the team has played before; `handles` gives the order the players are asked in
def trials(found: Iterable[Lineup], handles: Mapping[str, str]) -> list[Trial]:
    out = []
    for one, book in next_agents.walk(found):
        five = book.call(one.team, one.agents, one.map)
        last = book.last_time(one, one.map)
        if not five or not last:
            continue
        gone: list[str] = []
        names = []
        for p in sorted(one.agents, key=lambda p: (handles.get(p, "").lower(), p)):
            names.append((p, book.names(p, one.map, five[p], gone)))
            gone.append(one.agents[p])
        most = {p: ranked(book.on[p, one.map])[0][0] for p in one.agents if book.on[p, one.map]}
        fives = ranked(book.fives[one.team, one.map])
        seconds = {p: next(iter(book.names(p, one.map, a, [])[1:]), None) for p, a in five.items()}
        out.append(Trial(one, five, most, fives[0][0].split(), names, seconds, last))
    return out


# test -> series -> right and tries of the call, then of the guess, on the same tries
def scores(found: Iterable[Trial]) -> dict[str, dict[str, list[int]]]:
    out: dict[str, dict[str, list[int]]] = {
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


def replayed(t: Trial, handles: Mapping[str, str]) -> list[ReplayAgent]:
    return [
        ReplayAgent(
            player=handles[p],
            shown=shown,
            played=t.lineup.agents[p],
            hit=shown[:1] == [t.lineup.agents[p]],
        )
        for p, shown in t.names
    ]


def holdout(
    conn: Connection,
) -> tuple[list[FeatureNote], list[AgentsRecord], list[AgentsByLast]]:
    handles, keys = rows.handles(conn), history.series_keys(conn)
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    met = {(series, team): other for series, team, other, *_ in history_reads.series(conn)}
    found = trials(next_agents.lineups(conn), handles)
    records = [
        AgentsRecord(
            key=keys[t.lineup.series],
            team=slugs[t.lineup.team],
            opponent=slugs[met[t.lineup.series, t.lineup.team]],
            game_number=t.lineup.number,
            map=t.lineup.map,
            agents=replayed(t, handles),
            last=t.last,
        )
        for t in found
        if t.lineup.series in keys  # a series of two known teams
        and handles.keys() >= t.lineup.agents.keys()
    ]
    return notes(found), records, by_last(found)
