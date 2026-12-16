from collections import Counter
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.counters import UNTESTED, Claims
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import (
    AGENT_POOL_TEST,
    FOLLOW_TEST,
    LIGHT_RECENT_TEST,
    SITE_READ_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
    TRAIT_SURVIVED_TEST,
    habit_test,
    strength_of,
)
from val_scout.core.windows import ALL
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.schemas.enums import (
    EvalKind,
    HabitKey,
    LeagueWeapon,
    Unit,
    VetoAction,
    VetoWindow,
)
from val_scout.schemas.reference import BuyLeague, EvalRow, ReferenceOut, TestNote, WeaponLeague
from val_scout.services import habits, rows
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


def evidence_of(low: float | None) -> Evidence:
    if low is None:
        return Evidence.untested
    return Evidence.repeats if low > 0 else Evidence.history


def _row(kind: EvalKind, note: RepeatNote, key: str) -> EvalRow | None:
    if note.hit is None or note.league is None:
        return None
    return EvalRow(
        key=key,
        kind=kind,
        hit=note.hit,
        league=note.league,
        gain=note.value,
        gain_low=note.low,
        gain_high=note.high,
        evidence=evidence_of(note.low),
    )


# The tests with counts: the veto plan as shown (meta window), then the share gains.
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
            evidence=evidence_of(n.gain_low),
        )
        for n in evaluation.veto_holdout.by_window
        if n.window == VetoWindow.meta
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


# every test a `test` field can name: the habit tests, the spot tests, the first ban in an event
def reference_tests(evaluation: Evaluation) -> list[TestNote]:
    spots = [
        (EvalKind.spots_own.value, evaluation.spots_own),
        (EvalKind.spots_standard.value, evaluation.spots_standard),
        (EvalKind.first_ban_in_event.value, evaluation.first_ban),
        (SPOT_PLAYER_TEST, evaluation.spots_player),
        (SPOT_PLACEABLE_TEST, evaluation.spots_player_placeable),
        (AGENT_POOL_TEST, evaluation.agent_pool),
        (FOLLOW_TEST, evaluation.follow_up),
        (SITE_READ_TEST, evaluation.site_read),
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
    out += [
        TestNote(
            key=key,
            evidence=evidence_of(n.low),
            strength=strength_of(n.statistic, n.value, n.low),
            **n.model_dump(),
        )
        for key, n in spots
    ]
    return out + [
        TestNote(
            **n.model_dump(exclude={"label", "p"}),
            strength=strength_of(n.statistic, n.value, n.low),
        )
        for n in evaluation.features
    ]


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


# The habit notes come from `val-scout evaluate` (evaluate/evaluation.py), cached beside the build.
def build(conn: Connection, evaluation: Evaluation) -> ReferenceOut:
    return ReferenceOut(
        tests=reference_tests(evaluation),
        evaluation=held_out(evaluation),
        win_bands=evaluation.win_bands,
        buy_league=buy_league(conn),
        weapon_league=weapon_league(conn),
    )
