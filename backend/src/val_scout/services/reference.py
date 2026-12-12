from collections import Counter
from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, exists, func, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group
from val_scout.core.windows import ALL
from val_scout.dao.build_schema import loadouts, team_round
from val_scout.schemas.enums import (
    EvalKind,
    HabitKey,
    LeagueWeapon,
    OutlineLabel,
    Unit,
    VetoAction,
    VetoWindow,
)
from val_scout.schemas.reference import BuyLeague, EvalRow, ReferenceOut, WeaponLeague
from val_scout.services import operator, rows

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
    k, tr, lo = rows.kept(conn), team_round.c, loadouts.c
    out = []
    for weapon in LeagueWeapon:
        held = exists().where(
            lo.game_id == tr.game_id,
            lo.round == tr.round,
            lo.team_id == tr.team_id,
            ("," + lo["items"] + ",").like(f"%,{weapon},%"),
        )
        query = (
            select(
                func.count(),
                func.sum(cast(held, Integer)),
                func.sum(cast(tr.won, Integer)),
                func.sum(cast(and_(held, tr.won), Integer)),
            )
            .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
            .where(k.c.window == ALL)
        )
        found = conn.execute(query).one()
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


def _row(kind: EvalKind, note: RepeatNote) -> EvalRow | None:
    if note.hit is None or note.league is None or not keep_group(note.hit.n):
        return None
    return EvalRow(
        kind=kind,
        hit=note.hit,
        league=note.league,
        gain=note.value,
        gain_low=note.low,
        gain_high=note.high,
        beats_league=note.low is not None and note.low > 0,
    )


# The tests with counts: the veto plan as shown (meta window), then the share gains; a test over
# fewer units than the privacy floor is left out, its gain with it.
def held_out(evaluation: Evaluation) -> list[EvalRow]:
    out = [
        EvalRow(
            kind=VETO_KINDS[n.step],
            hit=Rate(x=n.hits, n=n.steps, unit=Unit.steps),
            league=Rate(x=n.league_hits, n=n.steps, unit=Unit.steps),
            gain=n.gain,
            gain_low=n.gain_low,
            gain_high=n.gain_high,
            beats_league=n.gain_low is not None and n.gain_low > 0,
        )
        for n in evaluation.veto_holdout.by_window
        if n.window == VetoWindow.meta and keep_group(n.steps)
    ]
    comp = next((n for n in evaluation.habit_notes if n.key == HabitKey.comp), None)
    shares = [
        (EvalKind.first_ban_in_event, evaluation.first_ban),
        *([(EvalKind.comp, comp)] if comp else []),
        (EvalKind.spots_own, evaluation.spots_own),
        (EvalKind.spots_standard, evaluation.spots_standard),
    ]
    out += [r for kind, note in shares if (r := _row(kind, note))]
    return out


# The habit notes come from `val-scout evaluate` (export/evaluation.py), cached beside the build.
def build(conn: Connection, evaluation: Evaluation) -> ReferenceOut:
    return ReferenceOut(
        habit_notes=evaluation.habit_notes,
        evaluation=held_out(evaluation),
        buy_league=buy_league(conn),
        weapon_league=weapon_league(conn),
        outline_labels=list(OutlineLabel),
    )
