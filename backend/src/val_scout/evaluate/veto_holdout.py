# Every series with a recorded veto is called from the series that started before it; only those
# from `FORECAST_FROM` on are scored, the days the weights were not chosen on.

from bisect import bisect_left
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.order import ranked
from val_scout.core.rules import FORECAST_FROM
from val_scout.evaluate.bootstrap import NOTHING, resampled, share_gain
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.evaluation import ReplayRecord, VetoHoldoutNote, VetoScoreNote
from val_scout.services import history, rows
from val_scout.services.veto import form as veto_form
from val_scout.services.veto import plan as veto_plan

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Mapping, Sequence
    from datetime import datetime

    from sqlalchemy import Connection

    from val_scout.services.veto.form import Book, Vetoed

type Slot = tuple[VetoWho, VetoAction]
LEAST_SERIES = 10  # an interval over fewer series is not shown


class Trial(NamedTuple):
    sid: str
    at: datetime
    who: VetoWho
    step: VetoAction
    seq: int  # place among the plan's steps, from 1
    verdict: VetoVerdict
    before: list[str]  # the names of the plan, no step of the veto known
    live: list[str]  # the names once the real bans and picks before the step are known
    played: tuple[str, ...]  # the maps played in the slot
    league: str | None  # the league's most common map at the step, for the plan
    league_live: str | None  # and once the real steps before it are known


def _actual(held: Vetoed) -> dict[Slot, frozenset[str]]:
    out: dict[Slot, set[str]] = defaultdict(set)
    seen: set[tuple[str, str]] = set()
    for team, action, m in held.steps:
        if action == VetoAction.decider:
            out[VetoWho.both, VetoAction.decider].add(m)
        elif team in held.teams:
            who = VetoWho.team if team == held.teams[0] else VetoWho.opponent
            if action == VetoAction.pick or (team, action) not in seen:
                out[who, VetoAction(action)].add(m)
            seen.add((team, action))
    return {k: frozenset(v) for k, v in out.items()}


# the maps really taken before a step; the decider is called when the second bans start
def _gone(held: Vetoed, slot: Slot) -> set[str]:
    sides = dict(zip(held.teams, (VetoWho.team, VetoWho.opponent), strict=True))
    out: set[str] = set()
    banned: set[str] = set()
    for team, action, m in held.steps:
        who = VetoWho.both if action == VetoAction.decider else sides.get(team or "")
        second_ban = action == VetoAction.ban and team in banned
        if (who, action) == slot or (second_ban and slot[1] == VetoAction.decider):
            break
        if action == VetoAction.ban and team:
            banned.add(team)
        out.add(m)
    return out


# the baseline: the most common map of every earlier series, among those open in the pool
class League:
    def __init__(self, vetoed: Sequence[Vetoed]) -> None:
        self.vetoed = vetoed
        self.counted = 0
        self.counts: dict[VetoAction, Counter[str]] = {a: Counter() for a in VetoAction}

    # `upto` never falls: the series are called in time order
    def read(self, upto: int) -> None:
        for v in self.vetoed[self.counted : upto]:
            for (_, action), maps in _actual(v).items():
                self.counts[action].update(maps)
        self.counted = upto

    def top(self, action: VetoAction, pool: Collection[str], gone: Collection[str]) -> str | None:
        return next(
            (m for m, _ in ranked(self.counts[action]) if m in pool and m not in gone), None
        )


def trials(book: Book) -> list[Trial]:
    out: list[Trial] = []
    league = League(book.vetoed)
    for target in book.vetoed:
        league.read(bisect_left(book.ats, target.at))
        pool = book.pool(target.at)
        if not pool:
            continue
        actual = _actual(target)
        team, opponent = book.forms(target.teams, target.at)
        series = {
            VetoWho.team: team.series,
            VetoWho.opponent: opponent.series,
            VetoWho.both: min(team.series, opponent.series),
        }
        used: set[str] = set()
        for seq, (slot, before) in enumerate(
            zip(veto_plan.ORDER, veto_plan.names(team, opponent), strict=False), 1
        ):
            who, action = slot
            named = league.top(action, pool, used)
            used.update([named] if named else [])
            if slot not in actual:
                continue
            gone = _gone(target, slot)
            out.append(
                Trial(
                    target.sid,
                    target.at,
                    who,
                    action,
                    seq=seq,
                    verdict=VetoVerdict.habit if series[who] else VetoVerdict.too_few,
                    before=before,
                    live=veto_plan.call(who, action, team, opponent, gone),
                    played=tuple(sorted(actual[slot])),
                    league=named,
                    league_live=league.top(action, pool, gone),
                )
            )
    return out


def _note(step: VetoAction, trials: Sequence[Trial], *, live: bool) -> VetoScoreNote:
    first: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])  # x, n, league x, n
    within = [0, 0]
    for t in trials:
        names, league = (t.live, t.league_live) if live else (t.before, t.league)
        s = first[t.sid]
        s[0] += names[:1] != [] and names[0] in t.played
        s[1] += 1
        s[2] += league in t.played
        s[3] += 1
        for i in range(2):
            within[i] += not set(names[: i + 2]).isdisjoint(t.played)
    x, n, bx = (sum(v[i] for v in first.values()) for i in (0, 1, 2))
    rate, gain = NOTHING, NOTHING
    if len(first) >= LEAST_SERIES:
        rate = resampled(first, lambda found: sum(v[0] for v in found) / sum(v[1] for v in found))
        gain = share_gain(first)
    return VetoScoreNote(
        step=step,
        series=len(first),
        steps=n,
        hits=x,
        hits_in_two=within[0],
        hits_in_three=within[1],
        low=rate.low,
        high=rate.high,
        league_hits=bx,
        gain=gain.value,
        gain_low=gain.low,
        gain_high=gain.high,
    )


def summarise(trials: Iterable[Trial], vetoed: int) -> VetoHoldoutNote:
    scored = [t for t in trials if t.at >= FORECAST_FROM]
    by_step = {a: found for a in VetoAction if (found := [t for t in scored if t.step == a])}
    return VetoHoldoutNote(
        vetoed_series=vetoed,
        scored_series=len({t.sid for t in scored}),
        before=[_note(a, found, live=False) for a, found in by_step.items()],
        live=[_note(a, found, live=True) for a, found in by_step.items()],
    )


# `team` is the lower ID, as scored; `labels` is series ID -> (key, team slug, opponent slug)
def replay_records(
    trials: Iterable[Trial], labels: Mapping[str, tuple[str, str, str]]
) -> list[ReplayRecord]:
    return [
        ReplayRecord(
            key=labels[t.sid][0],
            team=labels[t.sid][1],
            opponent=labels[t.sid][2],
            step=t.seq,
            who=t.who,
            action=t.step,
            shown=t.live,
            played=list(t.played),
            verdict=t.verdict,
        )
        for t in trials
        if t.sid in labels
    ]


def holdout(conn: Connection) -> tuple[VetoHoldoutNote, list[ReplayRecord]]:
    book = veto_form.book(conn)
    found = trials(book)
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    keys = history.series_keys(conn)
    labels = {
        v.sid: (keys[v.sid], slugs[v.teams[0]], slugs[v.teams[1]])
        for v in book.vetoed
        if v.sid in keys and set(v.teams) <= slugs.keys()
    }
    return summarise(found, len(book.vetoed)), replay_records(found, labels)
