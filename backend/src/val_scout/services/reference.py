from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.floor import keep_group
from val_scout.core.rules import (
    AGENT_POOL_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
    habit_test,
    strength_of,
)
from val_scout.core.windows import ALL
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.schemas.enums import (
    EvalKind,
    HabitKey,
    HabitTest,
    LeagueWeapon,
    Unit,
    VetoAction,
    VetoWindow,
)
from val_scout.schemas.reference import BuyLeague, EvalRow, ReferenceOut, TestNote, WeaponLeague
from val_scout.services import rows
from val_scout.services.operator import holds as operator

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from val_scout.schemas.reference import Evaluation, RepeatNote


def buy_league(conn: Connection) -> BuyLeague:
    total: Counter[str] = Counter()
    for (_, window), found in operator.held_rounds(conn).items():
        if window != ALL:
            continue
        for *_, n, held, won, held_won in found:
            total.update(n=n, held=held or 0, won=won or 0, held_won=held_won or 0)

    def rounds(x: int, sample_size: int) -> Rate:
        return Rate(x=x, n=sample_size, unit=Unit.rounds)

    return BuyLeague(
        held=rounds(total["held"], total["n"]),
        won_with=rounds(total["held_won"], total["held"]),
        won_without=rounds(total["won"] - total["held_won"], total["n"] - total["held"]),
    )


# Team-rounds of the kept maps (all window), by whether a player held the weapon at the end of the
# buy phase (an item id in the loadout) and whether the round was won.
def weapon_league(conn: Connection) -> list[WeaponLeague]:
    k = rows.kept(conn)
    out = []
    for weapon in LeagueWeapon:
        found = round_reads.weapon_league(conn, k, weapon)
        n, with_, won, with_won = (int(found[i] or 0) for i in range(4))
        out.append(
            WeaponLeague(
                weapon=weapon,
                held=Rate(x=with_, n=n, unit=Unit.rounds),
                won_with=Rate(x=with_won, n=with_, unit=Unit.rounds),
                won_without=Rate(x=won - with_won, n=n - with_, unit=Unit.rounds),
            )
        )
    return out


VETO_KINDS = {
    VetoAction.ban: EvalKind.veto_first_ban,
    VetoAction.pick: EvalKind.veto_pick,
    VetoAction.decider: EvalKind.veto_decider,
}


def _evidence(low: float | None) -> Evidence:
    if low is None:
        return Evidence.untested
    return Evidence.repeats if low > 0 else Evidence.history


def _row(kind: EvalKind, note: RepeatNote, key: str) -> EvalRow | None:
    if note.hit is None or note.league is None or not keep_group(note.hit.n):
        return None
    return EvalRow(
        key=key,
        kind=kind,
        hit=note.hit,
        league=note.league,
        gain=note.value,
        gain_low=note.low,
        gain_high=note.high,
        evidence=_evidence(note.low),
    )


# The tests with counts: the veto plan as shown (meta window), then the share gains; a test over
# fewer units than the privacy floor is left out, its gain with it.
def held_out(evaluation: Evaluation) -> list[EvalRow]:
    out = [
        EvalRow(
            key=VETO_KINDS[n.step].value,
            kind=VETO_KINDS[n.step],
            hit=Rate(x=n.hits, n=n.steps, unit=Unit.steps),
            league=Rate(x=n.league_hits, n=n.steps, unit=Unit.steps),
            gain=n.gain,
            gain_low=n.gain_low,
            gain_high=n.gain_high,
            evidence=_evidence(n.gain_low),
        )
        for n in evaluation.veto_holdout.by_window
        if n.window == VetoWindow.meta and keep_group(n.steps)
    ]
    comp = next((n for n in evaluation.habit_notes if n.key == HabitKey.comp), None)
    shares = [
        (EvalKind.first_ban_in_event, evaluation.first_ban, EvalKind.first_ban_in_event.value),
        *([(EvalKind.comp, comp, habit_test(HabitKey.comp, None))] if comp else []),
        (EvalKind.spots_own, evaluation.spots_own, EvalKind.spots_own.value),
        (EvalKind.spots_standard, evaluation.spots_standard, EvalKind.spots_standard.value),
    ]
    out += [r for kind, note, key in shares if (r := _row(kind, note, key))]
    return out


# Tests run on the GRID data outside this repo (research archive), rolling event hold-out, 2025 and
# after; counts are team-rounds or player-maps, and the bootstrap resamples series, so no team or
# map count is kept. The agent rule names the player on the agent that holds the weapon most
# league-wide; the baseline is the team's earlier main holder.
def _archived(
    key: str,
    hit: tuple[int, int],
    league: float,
    gain: tuple[float, float, float],
    unit: Unit,
) -> TestNote:
    x, n = hit
    # a league given as a share (spots: other teams' maps, a different n) has no count of its own
    counted = isinstance(league, int)
    return TestNote(
        key=key,
        evidence=Evidence.repeats,
        strength=strength_of(HabitTest.share_gain, gain[0], gain[1]),
        statistic=HabitTest.share_gain,
        maps=0,
        teams=0,
        value=gain[0],
        low=gain[1],
        high=gain[2],
        baseline=league / n if counted else league,
        hit=Rate(x=x, n=n, unit=unit),
        league=Rate(x=league, n=n, unit=unit) if counted else None,
    )


ARCHIVED_TESTS = [
    _archived("operator_holder_agent", (4095, 4763), 3246, (0.178, 0.144, 0.211), Unit.rounds),
    _archived("outlaw_holder_agent", (1571, 2198), 1195, (0.171, 0.139, 0.207), Unit.rounds),
    # top-1 agent of a player on the map from the last 20 maps, against all earlier maps
    _archived(AGENT_POOL_TEST, (1751, 5096), 1289, (0.091, 0.077, 0.106), Unit.maps),
    # a spot owned by one player, in the player's later maps on the agent; the league: other teams'
    _archived(SPOT_PLAYER_TEST, (332, 442), 0.52, (0.266, 0.176, 0.291), Unit.maps),
    _archived(SPOT_PLACEABLE_TEST, (111, 163), 0.519, (0.162, 0.085, 0.241), Unit.maps),
]


# every test a `test` field can name: the habit tests, the spot tests, the first ban in an event
def reference_tests(evaluation: Evaluation) -> list[TestNote]:
    spots = [
        (EvalKind.spots_own.value, evaluation.spots_own),
        (EvalKind.spots_standard.value, evaluation.spots_standard),
        (EvalKind.first_ban_in_event.value, evaluation.first_ban),
    ]
    out = [
        TestNote(
            key=habit_test(n.key, n.side),
            **n.model_dump(exclude={"key", "side", "evidence"}),
            evidence=Evidence.untested if n.value is None else n.evidence,
            strength=strength_of(n.statistic, n.value, n.low),
        )
        for n in evaluation.habit_notes
    ]
    return (
        out
        + [
            TestNote(
                key=key,
                evidence=_evidence(n.low),
                strength=strength_of(n.statistic, n.value, n.low),
                **n.model_dump(),
            )
            for key, n in spots
        ]
        + ARCHIVED_TESTS
    )


# The habit notes come from `val-scout evaluate` (evaluate/evaluation.py), cached beside the build.
def build(conn: Connection, evaluation: Evaluation) -> ReferenceOut:
    return ReferenceOut(
        tests=reference_tests(evaluation),
        evaluation=held_out(evaluation),
        buy_league=buy_league(conn),
        weapon_league=weapon_league(conn),
    )
