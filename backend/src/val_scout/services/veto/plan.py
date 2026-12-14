# A plan is history from the two stored veto answers: no forecast, no count made here.

from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence
from val_scout.core.rules import DECIDER_LEAST, FIRST_BAN_LEAST, PICK_LEAST, VETO_TEST
from val_scout.core.windows import is_patch_window
from val_scout.schemas.enums import VetoAction, VetoWho
from val_scout.schemas.veto import VetoOut, VetoPlanOut, VetoStep

if TYPE_CHECKING:
    from val_scout.core.evidence import Rate


@dataclass(frozen=True)
class Claim:
    evidence: Evidence
    test: str | None = None


# follows the first-ban step: the part that was tested; None: no stored veto
def claim(veto: VetoOut | None, *, meta: bool) -> Claim | None:
    if veto is None:
        return None
    if _next(veto, VetoAction.ban, set(), None) is None:
        return Claim(Evidence.history)
    return _ban(meta=meta)


# the maps both teams' latest series had in rotation, else the one pool there is; None: any map
def _pool(team: VetoOut | None, opponent: VetoOut | None) -> set[str] | None:
    pools = [set(v.pool) for v in (team, opponent) if v and v.pool]
    return (pools[0] & pools[-1] or pools[0]) if pools else None


# the most frequent map of this action in the pool and not used in an earlier step
def _next(
    veto: VetoOut | None, action: VetoAction, used: set[str], pool: set[str] | None
) -> tuple[str, Rate] | None:
    field = "first_bans" if action == VetoAction.ban else "picks"
    least = FIRST_BAN_LEAST if action == VetoAction.ban else PICK_LEAST
    rates = (
        [(m.map, getattr(m, field)) for m in veto.maps if m.map not in used and _in(m.map, pool)]
        if veto
        else []
    )
    shown = sorted(
        (p for p in rates if not p[1].hidden and p[1].x >= least),
        key=lambda p: (-p[1].x, p[0]),
    )
    return shown[0] if shown else None


# shortcut: the stored answers carry no series ids, so the two teams' deciders cannot be merged
# without counting their series against each other twice; the map with the most series for one
# team gives its own x/n. Merge by series id when the answers hold them.
def _decider(
    team: VetoOut | None, opponent: VetoOut | None, used: set[str], pool: set[str] | None
) -> tuple[str, Rate] | None:
    found = [
        (m.map, m.decider)
        for veto in (team, opponent)
        for m in (veto.maps if veto else [])
        if m.map not in used
        and _in(m.map, pool)
        and not m.decider.hidden
        and m.decider.x >= DECIDER_LEAST
    ]
    return min(found, key=lambda p: (-p[1].x, p[0])) if found else None


def _in(name: str, pool: set[str] | None) -> bool:
    return pool is None or name in pool


def _ban(*, meta: bool) -> Claim:
    return Claim(Evidence.repeats, VETO_TEST) if meta else Claim(Evidence.history)


# `gone`: maps already out of the pool (taken in the veto so far), as `VetoFollow.gone` names them;
# no step names one
# each team's habit or history is decided by the window its own answer was read in
def compose(
    team: VetoOut | None,
    opponent: VetoOut | None,
    *,
    team_window: str,
    opponent_window: str,
    gone: tuple[str, ...] = (),
) -> VetoPlanOut:
    tm, om = is_patch_window(team_window), is_patch_window(opponent_window)
    tv, ov = claim(team, meta=tm), claim(opponent, meta=om)
    wanted = [
        (VetoWho.team, VetoAction.ban, team, tv, _ban(meta=tm)),
        (VetoWho.opponent, VetoAction.ban, opponent, ov, _ban(meta=om)),
        (VetoWho.team, VetoAction.pick, team, tv, Claim(Evidence.history)),
        (VetoWho.opponent, VetoAction.pick, opponent, ov, Claim(Evidence.history)),
    ]
    pool = _pool(team, opponent)
    order: list[VetoStep] = []
    out_of_pool = set(gone)
    for who, action, veto, state, shown in wanted:
        if state is None:
            continue
        found = _next(veto, action, out_of_pool | {s.map for s in order if s.map}, pool)
        order.append(
            VetoStep(
                step=len(order) + 1,
                who=who,
                action=action,
                map=found[0] if found else None,
                rate=found[1] if found else None,
                evidence=(shown if found else Claim(Evidence.history)).evidence,
                test=shown.test if found else None,
            )
        )
    if found := _decider(team, opponent, out_of_pool | {s.map for s in order if s.map}, pool):
        order.append(
            VetoStep(
                step=len(order) + 1,
                who=VetoWho.both,
                action=VetoAction.decider,
                map=found[0],
                rate=found[1],
                evidence=Evidence.history,
            )
        )
    return VetoPlanOut(
        team_window=team_window,
        opponent_window=opponent_window,
        gone=list(dict.fromkeys(gone)),
        order=order,
    )
