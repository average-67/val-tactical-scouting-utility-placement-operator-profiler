from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Evidence, Share
from val_scout.core.rules import (
    AGENT_POOL_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
)
from val_scout.schemas.checks.accuracy import AccuracyHabit, AccuracyOut, AccuracyRow
from val_scout.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    HabitKey,
    HistoryKind,
    SampleUnit,
    VetoAction,
)

if TYPE_CHECKING:
    from val_scout.schemas.checks.evaluation import Evaluation, RepeatNote, VetoScoreNote

HABIT_PREFIX = "habit."
RESULT = {
    Evidence.repeats: AccuracyResult.holds_up,
    Evidence.history: AccuracyResult.record_only,
    Evidence.estimated: AccuracyResult.holds_up,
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


def _row(
    kind: AccuracyKind,
    evidence: Evidence,
    ours: Share | None,
    guess: Share | None,
    sample: tuple[int | None, SampleUnit | None] = (None, None),
) -> AccuracyRow:
    same = ours is not None and guess is not None and ours.total == guess.total
    result = RESULT[evidence]
    return AccuracyRow(
        kind=kind,
        ours=_share(ours) if same else None,
        guess=_share(guess) if same else None,
        sample=None if same else sample[0],
        sample_unit=None if same else sample[1],
        better=result == AccuracyResult.holds_up,
        result=result,
    )


def _note_row(
    kind: AccuracyKind, note: RepeatNote, evidence: Evidence | None = None
) -> AccuracyRow:
    counts = ((note.maps, SampleUnit.games), (note.teams, SampleUnit.teams))
    sample = next((c for c in counts if c[0]), (None, None))
    return _row(kind, evidence or evidence_of(note.low), note.hit, note.league, sample)


ROUND_CHANCE_ROW = AccuracyRow(
    kind=AccuracyKind.round_chance,
    ours=None,
    guess=None,
    sample=None,
    sample_unit=None,
    better=False,
    result=AccuracyResult.record_only,
)


def _veto_row(kind: AccuracyKind, note: VetoScoreNote | None) -> AccuracyRow:
    if note is None:
        return _row(kind, Evidence.untested, None, None)
    ours, guess = (Share(count=n, total=note.steps) for n in (note.hits, note.league_hits))
    in_three = Share(count=note.hits_in_three, total=note.steps)
    row = _row(kind, evidence_of(note.gain_low), ours, guess)
    return row.model_copy(update={"in_three": in_three})


def _evaluated(evaluation: Evaluation) -> list[AccuracyRow]:
    vetoes = {n.step: n for n in evaluation.veto_holdout.before}
    out = [_veto_row(kind, vetoes.get(step)) for step, kind in VETO_KINDS.items()]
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


def build(evaluation: Evaluation) -> AccuracyOut:
    return AccuracyOut(
        rows=[*_evaluated(evaluation), ROUND_CHANCE_ROW],
        agents_by_last=evaluation.agents_by_last,
        habits=_habit_rows(evaluation),
        history_only=list(HistoryKind),
    )
