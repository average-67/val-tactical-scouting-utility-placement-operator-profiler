from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Evidence, Share
from val_scout.core.rules import (
    AGENT_POOL_TEST,
    NOT_PROVEN,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
)
from val_scout.schemas.checks.accuracy import AccuracyHabit, AccuracyOut, AccuracyRow
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    AccuracyUse,
    HabitKey,
    SampleUnit,
    VetoAction,
)

if TYPE_CHECKING:
    from val_scout.schemas.checks.evaluation import Evaluation, RepeatNote, VetoScoreNote

HISTORY_KINDS = frozenset(
    {
        AccuracyKind.overview_record,
        AccuracyKind.overview_duels,
        AccuracyKind.utility_hit_cells,
        AccuracyKind.operator_setup_cell,
        AccuracyKind.operator_kill_angle,
        AccuracyKind.operator_possession_shift,
        AccuracyKind.operator_win,
        AccuracyKind.operator_opening_duel,
        AccuracyKind.operator_late_buys,
    }
)
CHECK_KINDS = frozenset({AccuracyKind.match_history, AccuracyKind.replay})
HISTORY_HABITS = frozenset({HabitKey.pistol, HabitKey.spacing, HabitKey.utility_5})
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
    use = AccuracyUse.history if kind in HISTORY_KINDS else AccuracyUse.call
    use = AccuracyUse.check if kind in CHECK_KINDS else use
    counted = ours is not None and (guess is not None or use == AccuracyUse.check)
    result = RESULT[evidence]
    if use == AccuracyUse.history and result == AccuracyResult.holds_up:
        result = AccuracyResult.record_only
    return AccuracyRow(
        kind=kind,
        ours=_share(ours) if counted else None,
        guess=_share(guess) if counted else None,
        sample=None if counted else sample[0],
        sample_unit=None if counted else sample[1],
        better=use == AccuracyUse.call and result == AccuracyResult.holds_up,
        result=result,
        use=use,
        strong_teams=False,
    )


def _note_row(
    kind: AccuracyKind, note: RepeatNote, evidence: Evidence | None = None
) -> AccuracyRow:
    counts = ((note.maps, SampleUnit.games), (note.teams, SampleUnit.teams))
    sample = next((c for c in counts if c[0]), (None, None))
    row = _row(kind, evidence or evidence_of(note.low), note.hit, note.league, sample)
    strong = isinstance(note, FeatureNote) and note.strong_teams
    return row.model_copy(update={"strong_teams": strong})


def _veto_row(kind: AccuracyKind, note: VetoScoreNote | None) -> AccuracyRow:
    if note is None:
        row = _row(kind, Evidence.untested, None, None)
        if kind == AccuracyKind.veto_decider:
            return row.model_copy(update={"use": AccuracyUse.history})
        return row
    ours, guess = (Share(count=n, total=note.steps) for n in (note.hits, note.league_hits))
    row = _row(kind, evidence_of(note.gain_low), ours, guess)
    update = {
        "in_three": Share(count=note.hits_in_three, total=note.steps),
        "guess_in_three": Share(count=note.league_hits_in_three, total=note.steps),
    }
    if kind == AccuracyKind.veto_decider and not row.better:
        update["use"] = AccuracyUse.history
    return row.model_copy(update=update)


def _feature_row(note: FeatureNote) -> AccuracyRow:
    row = _note_row(AccuracyKind(note.key), note, note.evidence)
    if row.kind == AccuracyKind.maps_utility and not row.better:
        return row.model_copy(update={"use": AccuracyUse.history})
    return row


def _evaluated(evaluation: Evaluation) -> list[AccuracyRow]:
    vetoes = {n.step: n for n in evaluation.veto_holdout.before}
    out = [_veto_row(kind, vetoes.get(step)) for step, kind in VETO_KINDS.items()]
    comp = next((n for n in evaluation.habit_notes if n.key == HabitKey.comp), None)
    out += [
        _note_row(AccuracyKind.first_ban_in_event, evaluation.first_ban),
        *([_note_row(AccuracyKind.comp, comp)] if comp else []),
        _note_row(AccuracyKind.spots_own, evaluation.spots_own),
        _note_row(AccuracyKind.spots_seen, evaluation.spots_seen),
        _note_row(AccuracyKind.spots_standard, evaluation.spots_standard),
        _note_row(AccuracyKind(SPOT_PLAYER_TEST), evaluation.spots_player),
        _note_row(AccuracyKind(SPOT_PLACEABLE_TEST), evaluation.spots_player_placeable),
        _note_row(AccuracyKind(AGENT_POOL_TEST), evaluation.agent_pool),
    ]
    out += [_feature_row(n) for n in evaluation.features]
    return sorted(out, key=lambda r: list(AccuracyUse).index(r.use))


def _habit_rows(evaluation: Evaluation) -> list[AccuracyHabit]:
    out = []
    for n in evaluation.habit_notes:
        use = AccuracyUse.history if n.key in HISTORY_HABITS else AccuracyUse.call
        evidence = Evidence.untested if n.value is None else n.evidence
        result = RESULT[evidence]
        if use == AccuracyUse.history and result == AccuracyResult.holds_up:
            result = AccuracyResult.record_only
        counted = n.hit is not None and n.league is not None
        out.append(
            AccuracyHabit(
                habit=n.key,
                side=n.side,
                result=result,
                ours=_share(n.hit) if counted else None,
                guess=_share(n.league) if counted else None,
                use=use,
                strong_teams=n.strong_teams and use == AccuracyUse.call,
            )
        )
    return out


def differences(found: AccuracyOut) -> list[str]:
    rows = {r.kind: r for r in found.rows}
    out = [f"{kind} has no row" for kind in AccuracyKind if kind not in rows]
    moved = HISTORY_KINDS | {AccuracyKind.veto_decider}
    out += [
        f"{r.kind} is history, the app calls it"
        for r in rows.values()
        if r.use == AccuracyUse.history and r.kind not in moved
    ]
    calls: list[tuple[str, AccuracyRow | AccuracyHabit]] = [(r.kind.value, r) for r in found.rows]
    calls += [(f"habit {h.habit} {h.side or ''}".rstrip(), h) for h in found.habits]
    return out + [
        f"{name} is {r.result}, the app calls it"
        for name, r in calls
        if r.use == AccuracyUse.call
        and r.result != AccuracyResult.holds_up
        and name not in NOT_PROVEN
    ]


def build(evaluation: Evaluation) -> AccuracyOut:
    return AccuracyOut(
        rows=_evaluated(evaluation),
        agents_by_last=evaluation.agents_by_last,
        habits=_habit_rows(evaluation),
    )
