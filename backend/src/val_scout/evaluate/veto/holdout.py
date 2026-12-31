from bisect import bisect_left
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.order import ranked
from val_scout.core.rules import FORECAST_FROM
from val_scout.evaluate.base.bootstrap import NOTHING, resampled, share_gain
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import ReplayRecord, VetoHoldoutNote, VetoScoreNote
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho
from val_scout.services.matches.history import series_keys
from val_scout.services.veto import form as veto_form
from val_scout.services.veto import plan as veto_plan

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Mapping, Sequence
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.services.veto.form import Book, Vetoed

type Slot = tuple[VetoWho, VetoAction]
LEAST_SERIES = 10
RECENT_SERIES = 10


class Trial(NamedTuple):
    sid: int
    at: datetime
    who: VetoWho
    step: VetoAction
    seq: int
    verdict: VetoVerdict
    before: list[str]
    live: list[str]
    played: tuple[str, ...]
    league: str | None
    league_live: str | None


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


class League:
    def __init__(self, vetoed: Sequence[Vetoed]) -> None:
        self.vetoed = vetoed
        self.counts: dict[VetoAction, Counter[str]] = {a: Counter() for a in VetoAction}

    def read(self, upto: int) -> None:
        self.counts = {a: Counter() for a in VetoAction}
        for v in self.vetoed[max(0, upto - RECENT_SERIES) : upto]:
            for (_, action), maps in _actual(v).items():
                self.counts[action].update(maps)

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


def _note(step: VetoAction, tried: Sequence[Trial], *, live: bool) -> VetoScoreNote:
    first: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    within = [0, 0]
    for t in tried:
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


def summarise(tried: Iterable[Trial], vetoed: int) -> VetoHoldoutNote:
    scored = [t for t in tried if t.at >= FORECAST_FROM]
    by_step = {a: found for a in VetoAction if (found := [t for t in scored if t.step == a])}
    return VetoHoldoutNote(
        vetoed_series=vetoed,
        scored_series=len({t.sid for t in scored}),
        before=[_note(a, found, live=False) for a, found in by_step.items()],
        live=[_note(a, found, live=True) for a, found in by_step.items()],
    )


def replay_records(
    tried: Iterable[Trial], labels: Mapping[int, tuple[str, str, str]]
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
        for t in tried
        if t.sid in labels
    ]


class Vetoes(Study[tuple[VetoHoldoutNote, list[ReplayRecord]]]):
    name = "vetoes"
    hackathon_only = True

    def run(self, store: Store) -> tuple[VetoHoldoutNote, list[ReplayRecord]]:
        book = veto_form.book(store)
        found = trials(book)
        keys = series_keys(store)
        labels = {v.sid: (keys[v.sid], *v.teams) for v in book.vetoed if v.sid in keys}
        return summarise(found, len(book.vetoed)), replay_records(found, labels)
