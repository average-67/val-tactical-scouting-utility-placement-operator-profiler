import json
from typing import TYPE_CHECKING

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
    SampleUnit,
    VetoAction,
)

if TYPE_CHECKING:
    from val_scout.schemas.evaluation import Evaluation, RepeatNote

HABIT_PREFIX = "habit."
SNAPSHOT = DATA / "accuracy_snapshot.json"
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


# ours and guess are given only on the same tries: a guess over other tries is not comparable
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


# the round chance is tested in squared error, not hits: no hit counts, so a record row
ROUND_CHANCE_ROW = AccuracyRow(
    kind=AccuracyKind.round_chance,
    ours=None,
    guess=None,
    sample=None,
    sample_unit=None,
    better=False,
    result=AccuracyResult.record_only,
)


# `series` is the held-out series each research test scored; the three veto rows are the counts of
# the full data, for a build with no series after `FORECAST_FROM` to score
def snapshot() -> list[AccuracyRow]:
    return [
        AccuracyRow(
            kind=r["kind"],
            ours=r["ours"],
            guess=r["guess"],
            sample=None if r["ours"] else r.get("series"),
            sample_unit=SampleUnit.series if r.get("series") and not r["ours"] else None,
            better=r["result"] == AccuracyResult.holds_up,
            result=r["result"],
            in_three=r.get("in_three"),
        )
        for r in json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    ]


def _evaluated(evaluation: Evaluation) -> list[AccuracyRow]:
    out = [
        _row(
            VETO_KINDS[n.step],
            evidence_of(n.gain_low),
            Share(count=n.hits, total=n.steps),
            Share(count=n.league_hits, total=n.steps),
        ).model_copy(update={"in_three": Share(count=n.hits_in_three, total=n.steps)})
        for n in evaluation.veto_holdout.before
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


# What `val-scout evaluate` computes stays computed; the snapshot adds the rows only research made.
def build(evaluation: Evaluation) -> AccuracyOut:
    rows = _evaluated(evaluation)
    found = {r.kind for r in rows}
    return AccuracyOut(
        rows=[*rows, *(r for r in [ROUND_CHANCE_ROW, *snapshot()] if r.kind not in found)],
        agents_by_last=evaluation.agents_by_last,
        habits=_habit_rows(evaluation),
        history_only=list(HistoryKind),
    )
