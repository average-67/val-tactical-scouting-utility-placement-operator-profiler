import json
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.counters import UNTESTED, Claims
from val_scout.core.evidence import Evidence, Share
from val_scout.core.rules import (
    AGENT_POOL_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
)
from val_scout.dao.profiles import DATA
from val_scout.schemas.accuracy import AccuracyHabit, AccuracyOut, AccuracyRow
from val_scout.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    HabitKey,
    HistoryKind,
    VetoAction,
    VetoWindow,
)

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


def _share(rate: Share | None) -> Share | None:
    return None if rate is None else Share(count=rate.count, total=rate.total)


# ours and guess are given only on the same tries: a guess over other tries is not comparable
def _row(
    kind: AccuracyKind,
    evidence: Evidence,
    ours: Share | None,
    guess: Share | None,
    sample: tuple[int, int] = (0, 0),
) -> AccuracyRow:
    same = ours is not None and guess is not None and ours.total == guess.total
    result = RESULT[evidence]
    return AccuracyRow(
        kind=kind,
        ours=_share(ours) if same else None,
        guess=_share(guess) if same else None,
        maps=sample[0] or None,
        teams=sample[1] or None,
        better=result == AccuracyResult.holds_up,
        result=result,
    )


def _note_row(
    kind: AccuracyKind, note: RepeatNote, evidence: Evidence | None = None
) -> AccuracyRow:
    return _row(
        kind, evidence or evidence_of(note.low), note.hit, note.league, (note.maps, note.teams)
    )


# the round chance is tested in squared error, not hits: no hit counts, so a record row
ROUND_CHANCE_ROW = AccuracyRow(
    kind=AccuracyKind.round_chance,
    ours=None,
    guess=None,
    better=False,
    result=AccuracyResult.record_only,
)


# `series` is the held-out series each research test scored (research archive phase-a2-2026-12-19:
# engine-val/results RERUN5 and engine-val/spec/out; FINAL_VAL ids MV-5, MV-210, MV-234, MV-280,
# MV-281, SP-V2a, SP-V2d, SP-V9, SP-V2e, SP-XL4)
def snapshot() -> list[AccuracyRow]:
    return [
        AccuracyRow(
            kind=r["kind"],
            ours=r["ours"],
            guess=r["guess"],
            series=r.get("series"),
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
            Share(count=n.hits, total=n.steps),
            Share(count=n.league_hits, total=n.steps),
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
        _note_row(AccuracyKind(n.key), n, n.evidence)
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
    claims: Claims = UNTESTED


def served(evaluation: Evaluation) -> Served:
    return Served(Claims.of(lambda key: evidence_for(evaluation, key)))


def evidence_for(evaluation: Evaluation, key: str) -> Evidence:
    note = next((n for n in evaluation.features if n.key == key), None)
    return Evidence.untested if note is None else note.evidence


# What `val-scout evaluate` computes stays computed; the snapshot adds the rows only research made.
def build(evaluation: Evaluation) -> AccuracyOut:
    rows = _evaluated(evaluation)
    found = {r.kind for r in rows}
    return AccuracyOut(
        rows=[*rows, *(r for r in [ROUND_CHANCE_ROW, *snapshot()] if r.kind not in found)],
        habits=_habit_rows(evaluation),
        history_only=list(HistoryKind),
    )
