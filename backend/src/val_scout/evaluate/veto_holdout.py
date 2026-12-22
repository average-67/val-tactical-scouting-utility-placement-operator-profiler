# shortcut: the meta window is the latest patches until META_MAPS maps as of the series, without the
# export's widening rule (no effect on a forecast); one orientation per series.

from bisect import bisect_left
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.order import ranked
from val_scout.core.windows import META_MAPS, PATCHES, patch_version
from val_scout.dao.build_reads import vetoes as veto_reads
from val_scout.evaluate.bootstrap import NOTHING, resampled, share_gain
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho, VetoWindow
from val_scout.schemas.evaluation import (
    ReplayRecord,
    VetoHoldoutNote,
    VetoVerdictNote,
    VetoWindowNote,
)
from val_scout.services import history, rows
from val_scout.services.veto import history as veto
from val_scout.services.veto import plan as veto_plan

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Mapping, Sequence
    from datetime import datetime

    from sqlalchemy import Connection

    from val_scout.schemas.veto import VetoOut, VetoStep
    from val_scout.services.veto.history import Steps

type Slot = tuple[VetoWho, VetoAction]
SLOTS: tuple[Slot, ...] = (
    (VetoWho.team, VetoAction.ban),
    (VetoWho.opponent, VetoAction.ban),
    (VetoWho.team, VetoAction.pick),
    (VetoWho.opponent, VetoAction.pick),
    (VetoWho.both, VetoAction.decider),
)
LEAST_SERIES = 10  # an interval over fewer series is not shown
ACTIONS = (VetoAction.ban, VetoAction.pick, VetoAction.decider)


class Held(NamedTuple):
    sid: str
    at: datetime
    season: str
    teams: tuple[str, str]  # sorted; the first is "the team" of the plan
    steps: Steps


class Played(NamedTuple):
    sid: str
    at: datetime
    patch: str | None


class Trial(NamedTuple):
    sid: str
    who: VetoWho
    step: VetoAction
    verdict: VetoVerdict
    app: bool | None  # None: no map named
    seq: int  # place among the plan's steps, from 1
    shown: str | None  # the replay's map: the real bans and picks before the step are known
    shown_verdict: VetoVerdict
    played: tuple[str, ...]  # the maps played in the slot
    windows: dict[VetoWindow, bool | None]
    league: bool


def _hit(step: VetoStep | None, actual: frozenset[str]) -> bool | None:
    return None if step is None or step.map is None else step.map in actual


def _actual(held: Held) -> dict[Slot, frozenset[str]]:
    a = held.teams[0]
    out: dict[Slot, set[str]] = defaultdict(set)
    seen: set[tuple[str, str]] = set()
    for team, action, m in held.steps:
        if action == VetoAction.decider:
            out[VetoWho.both, VetoAction.decider].add(m)
        elif team in held.teams:
            who = VetoWho.team if team == a else VetoWho.opponent
            if action == VetoAction.pick or (team, action) not in seen:
                out[who, VetoAction(action)].add(m)
            seen.add((team, action))
    return {k: frozenset(v) for k, v in out.items()}


# the maps really taken before a step; the decider is called when the second bans start
def _gone(held: Held, slot: Slot) -> set[str]:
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


class Holdout:
    def __init__(self, held: Iterable[Held], plays: Mapping[str, Sequence[Played]]) -> None:
        self.held = sorted(held, key=lambda h: (h.at, h.sid))
        self.plays = plays
        ats = [h.at for h in self.held]
        # a series starting at the same time as another does not see it: strictly earlier only
        self.seen = [bisect_left(ats, h.at) for h in self.held]
        at_sid: dict[str, list[int]] = defaultdict(list)
        for i, h in enumerate(self.held):
            at_sid[h.sid].append(i)
        self.mine = {
            t: sorted(i for sid in {p.sid for p in ps} for i in at_sid.get(sid, ()))
            for t, ps in plays.items()
        }
        self.counted = 0
        self.counts: dict[VetoAction, Counter[str]] = {a: Counter() for a in ACTIONS}

    def _earlier(self, team: str, index: int) -> list[Held]:
        mine = self.mine.get(team, [])
        return [self.held[i] for i in reversed(mine[: bisect_left(mine, self.seen[index])])]

    def _meta(self, team: str, target: Held) -> set[str] | None:
        games = [p for p in self.plays.get(team, ()) if p.patch and p.at < target.at]
        newest = sorted({p.patch for p in games if p.patch}, key=patch_version, reverse=True)
        for first in newest:
            span = {p for p in newest if patch_version(p) >= patch_version(first)}
            inside = {p.sid for p in games if p.patch in span}
            if sum(p.patch in span for p in games) >= META_MAPS:
                return inside
        return None

    def _veto(self, team: str, index: int, window: VetoWindow) -> VetoOut | None:
        target = self.held[index]
        earlier = self._earlier(team, index)
        if window == VetoWindow.season:
            earlier = [h for h in earlier if h.season == target.season]
        elif window == VetoWindow.meta:
            meta = self._meta(team, target)
            earlier = [] if meta is None else [h for h in earlier if h.sid in meta]
        return veto.summarise(team, [h.steps for h in earlier])

    def _plan(self, index: int, mine: VetoWindow, theirs: VetoWindow) -> dict[Slot, VetoStep]:
        a, b = self.held[index].teams
        plan = veto_plan.compose(
            self._veto(a, index, mine),
            self._veto(b, index, theirs),
            team_window=_plan_window(mine),
            opponent_window=_plan_window(theirs),
        )
        return {(s.who, s.action): s for s in plan.order}

    # the baseline names only maps of the active pool: those of the latest earlier series
    def _league(self, index: int) -> dict[Slot, str | None]:
        upto = self.seen[index]
        if upto < self.counted:
            self.counted = 0
            self.counts = {a: Counter() for a in ACTIONS}
        counts = self.counts
        for h in self.held[self.counted : upto]:
            for (_, action), maps in _actual(h).items():
                counts[action].update(maps)
        self.counted = upto
        pool = {m for _, _, m in self.held[upto - 1].steps} if upto else set()
        used: set[str] = set()
        out: dict[Slot, str | None] = {}
        for who, action in SLOTS:
            top = [m for m, _ in ranked(counts[action]) if m not in used and m in pool]
            out[who, action] = top[0] if top else None
            used.update(top[:1])
        return out

    def trials(self) -> list[Trial]:
        out: list[Trial] = []
        for i, target in enumerate(self.held):
            actual, league = _actual(target), self._league(i)
            plans = {w: self._plan(i, w, w) for w in VetoWindow}
            mine, theirs = (
                VetoWindow.season if self._meta(t, target) is None else VetoWindow.meta
                for t in target.teams
            )
            app = self._plan(i, mine, theirs)
            a, b = target.teams
            known = self._veto(a, i, mine), self._veto(b, i, theirs)
            habit = {
                (VetoWho.team, VetoAction.ban): mine == VetoWindow.meta,
                (VetoWho.opponent, VetoAction.ban): theirs == VetoWindow.meta,
            }
            for slot in SLOTS:
                if slot not in actual or league[slot] is None:
                    continue
                found = app.get(slot)
                shown = veto_plan.call(*slot, *known, _gone(target, slot))
                meta = habit.get(slot, False)
                out.append(
                    Trial(
                        target.sid,
                        *slot,
                        verdict=_verdict(found.map if found else None, meta=meta),
                        app=_hit(found, actual[slot]),
                        seq=SLOTS.index(slot) + 1,
                        shown=shown,
                        shown_verdict=_verdict(shown, meta=meta),
                        played=tuple(sorted(actual[slot])),
                        windows={w: _hit(p.get(slot), actual[slot]) for w, p in plans.items()},
                        league=league[slot] in actual[slot],
                    )
                )
        return out


def _plan_window(window: VetoWindow) -> veto_plan.PlanWindow:
    meta = window == VetoWindow.meta
    return veto_plan.PlanWindow(PATCHES if meta else window.value, meta)


def _verdict(named: str | None, *, meta: bool) -> VetoVerdict:
    if named is None:
        return VetoVerdict.too_few
    return VetoVerdict.habit if meta else VetoVerdict.history


type Items = dict[str, tuple[int, int, int, int]]  # series -> x, n, league x, n


def _note(step: VetoAction, items: Items, *, scored: bool = True) -> dict:
    x, n, bx = (sum(v[i] for v in items.values()) for i in (0, 1, 2))
    rate, gain = NOTHING, NOTHING
    if scored and len(items) >= LEAST_SERIES:
        rate = resampled(items, lambda found: sum(v[0] for v in found) / sum(v[1] for v in found))
        gain = share_gain(items)
    return {
        "step": step,
        "series": len(items),
        "steps": n,
        "hits": x,
        "low": rate.low,
        "high": rate.high,
        "league_hits": bx,
        "gain": gain.value,
        "gain_low": gain.low,
        "gain_high": gain.high,
    }


def _items(trials: Iterable[Trial], hit: Callable[[Trial], bool | None]) -> Items:
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for t in trials:
        s = out[t.sid]
        s[0] += bool(hit(t))
        s[1] += 1
        s[2] += t.league
        s[3] += 1
    return {sid: (s[0], s[1], s[2], s[3]) for sid, s in out.items()}


def summarise(trials: Sequence[Trial], vetoed: int) -> VetoHoldoutNote:
    by_verdict, by_window = [], []
    for action in ACTIONS:
        of = [t for t in trials if t.step == action]
        for verdict in VetoVerdict:
            found = [t for t in of if t.verdict == verdict]
            if found:
                items = _items(found, lambda t: t.app)
                by_verdict.append(
                    VetoVerdictNote(
                        verdict=verdict,
                        **_note(action, items, scored=verdict != VetoVerdict.too_few),
                    )
                )
        meta = [t for t in of if t.windows[VetoWindow.meta] is not None]
        for w in VetoWindow if meta else ():
            hits = _items(meta, lambda t, win=w: t.windows[win])
            every = _items(meta, lambda t: t.windows[VetoWindow.all])
            paired = {k: (v[0], v[1], every[k][0], v[1]) for k, v in hits.items()}
            over = share_gain(paired) if len(paired) >= LEAST_SERIES else NOTHING
            by_window.append(
                VetoWindowNote(
                    window=w,
                    over_all=over.value,
                    over_all_low=over.low,
                    over_all_high=over.high,
                    **_note(action, hits),
                )
            )
    return VetoHoldoutNote(
        vetoed_series=vetoed,
        scored_series=len({t.sid for t in trials}),
        by_verdict=by_verdict,
        by_window=by_window,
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
            shown=t.shown,
            played=list(t.played),
            verdict=t.shown_verdict,
        )
        for t in trials
        if t.sid in labels
    ]


def holdout(conn: Connection) -> tuple[VetoHoldoutNote, list[ReplayRecord]]:
    steps: dict[str, Steps] = defaultdict(list)
    for sid, team, action, m in veto_reads.steps(conn):
        steps[sid].append((team, action, m))
    info = veto_reads.series_teams(conn, sorted(steps))
    teams: dict[str, list[str]] = defaultdict(list)
    for sid, team, *_ in info:
        teams[sid].append(team)
    at = {sid: (when, season) for sid, _, when, season in info}
    u = rows.units(conn)
    plays: dict[str, list[Played]] = defaultdict(list)
    for team, sid, when, patch in veto_reads.kept_plays(conn, u):
        plays[team].append(Played(sid, when, patch))
    held = [
        Held(sid, *at[sid], (a, b), steps[sid])
        for sid, (a, b) in ((s, sorted(t)) for s, t in teams.items())
        if len(teams[sid]) == 2 and sid in at  # noqa: PLR2004 - a series is two teams
    ]
    trials = Holdout(held, plays).trials()
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    keys = history.series_keys(conn)
    labels = {
        h.sid: (keys[h.sid], slugs[h.teams[0]], slugs[h.teams[1]])
        for h in held
        if h.sid in keys and set(h.teams) <= slugs.keys()
    }
    return summarise(trials, len(steps)), replay_records(trials, labels)
