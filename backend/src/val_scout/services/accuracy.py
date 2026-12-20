import json
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.counters import UNTESTED, Claims
from val_scout.core.evidence import Evidence, Rate, Share
from val_scout.core.rules import (
    AGENT_POOL_TEST,
    LIGHT_RECENT_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
    TRAIT_SURVIVED_TEST,
)
from val_scout.dao.profiles import DATA
from val_scout.schemas.accuracy import AccuracyHabit, AccuracyOut, AccuracyRow
from val_scout.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    HabitKey,
    HistoryKind,
    Unit,
    VetoAction,
    VetoWindow,
)
from val_scout.services import habits

if TYPE_CHECKING:
    from val_scout.schemas.evaluation import Evaluation, RepeatNote

HABIT_PREFIX = "habit."
SNAPSHOT = DATA / "accuracy_snapshot.json"
RESULT = {
    Evidence.repeats: AccuracyResult.holds_up,
    Evidence.history: AccuracyResult.record_only,
    Evidence.estimated: AccuracyResult.record_only,
    Evidence.untested: AccuracyResult.too_few_games,
}
VETO_KINDS = {
    VetoAction.ban: AccuracyKind.veto_first_ban,
    VetoAction.pick: AccuracyKind.veto_pick,
    VetoAction.decider: AccuracyKind.veto_decider,
}


def evidence_of(low: float | None) -> Evidence:
    if low is None:
        return Evidence.untested
    return Evidence.repeats if low > 0 else Evidence.history


def _share(rate: Rate | None) -> Share | None:
    return None if rate is None else Share(count=rate.x, total=rate.n)


# ours and guess are given only on the same tries: a guess over other tries is not comparable
def _row(
    kind: AccuracyKind, evidence: Evidence, ours: Rate | None, guess: Rate | None
) -> AccuracyRow:
    same = ours is not None and guess is not None and ours.n == guess.n
    result = RESULT[evidence]
    return AccuracyRow(
        kind=kind,
        ours=_share(ours) if same else None,
        guess=_share(guess) if same else None,
        better=result == AccuracyResult.holds_up,
        result=result,
    )


def _note_row(
    kind: AccuracyKind, note: RepeatNote, evidence: Evidence | None = None
) -> AccuracyRow:
    return _row(kind, evidence or evidence_of(note.low), note.hit, note.league)


def snapshot() -> list[AccuracyRow]:
    return [
        AccuracyRow(
            kind=r["kind"],
            ours=r["ours"],
            guess=r["guess"],
            better=r["result"] == AccuracyResult.holds_up,
            result=r["result"],
        )
        for r in json.loads(SNAPSHOT.read_text())
    ]


# every test `val-scout evaluate` runs, one row each: the veto plan as shown (meta window), then the
# share gains, the player tests and the feature tests
def _evaluated(evaluation: Evaluation) -> list[AccuracyRow]:
    out = [
        _row(
            VETO_KINDS[n.step],
            evidence_of(n.gain_low),
            Rate(x=n.hits, n=n.steps, unit=Unit.steps),
            Rate(x=n.league_hits, n=n.steps, unit=Unit.steps),
        )
        for n in evaluation.veto_holdout.by_window
        if n.window == VetoWindow.meta
    ]
    comp = next((n for n in evaluation.habit_notes if n.key == HabitKey.comp), None)
    out += [
        _note_row(AccuracyKind.first_ban_in_event, evaluation.first_ban),
        *([_note_row(AccuracyKind.comp, comp)] if comp else []),
        _note_row(AccuracyKind.spots_own, evaluation.spots_own),
        _note_row(AccuracyKind.spots_standard, evaluation.spots_standard),
        _note_row(AccuracyKind(SPOT_PLAYER_TEST), evaluation.spots_player),
        _note_row(AccuracyKind(SPOT_PLACEABLE_TEST), evaluation.spots_player_placeable),
        _note_row(AccuracyKind(AGENT_POOL_TEST), evaluation.agent_pool),
    ]
    return out + [
        _note_row(AccuracyKind(n.key.value), n, n.evidence)
        for n in evaluation.features
        if not n.key.startswith(HABIT_PREFIX)
    ]


# a feature test keyed `habit.<habit>` (the early utility share) is a habit result, sides pooled
def _habit_rows(evaluation: Evaluation) -> list[AccuracyHabit]:
    extra = [
        AccuracyHabit(
            habit=HabitKey(n.key.removeprefix(HABIT_PREFIX)),
            side=None,
            result=RESULT[n.evidence],
        )
        for n in evaluation.features
        if n.key.startswith(HABIT_PREFIX)
    ]
    return [
        AccuracyHabit(
            habit=n.key,
            side=n.side,
            result=RESULT[Evidence.untested if n.value is None else n.evidence],
        )
        for n in evaluation.habit_notes
    ] + extra


@dataclass(frozen=True, slots=True)
class Served:
    strengths: habits.Strengths | None = None
    claims: Claims = UNTESTED
    survived: Evidence = Evidence.untested
    light_recent: Evidence = Evidence.untested
    agent_pool: Evidence = Evidence.history


def served(evaluation: Evaluation) -> Served:
    return Served(
        habits.strengths(evaluation),
        Claims.of(lambda key: evidence_for(evaluation, key)),
        evidence_for(evaluation, TRAIT_SURVIVED_TEST),
        evidence_for(evaluation, LIGHT_RECENT_TEST),
        evidence_of(evaluation.agent_pool.low),
    )


def evidence_for(evaluation: Evaluation, key: str) -> Evidence:
    note = next((n for n in evaluation.features if n.key == key), None)
    return Evidence.untested if note is None else note.evidence


# What `val-scout evaluate` computes stays computed; the snapshot adds the rows only research made.
def build(evaluation: Evaluation) -> AccuracyOut:
    rows = _evaluated(evaluation)
    found = {r.kind for r in rows}
    return AccuracyOut(
        rows=[*rows, *(r for r in snapshot() if r.kind not in found)],
        habits=_habit_rows(evaluation),
        history_only=list(HistoryKind),
    )
