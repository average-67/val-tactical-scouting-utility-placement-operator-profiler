# A plan is history from the two stored veto answers: no forecast, no count made here.

from typing import TYPE_CHECKING

from val_scout.core.windows import is_patch_window
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.veto import VetoOut, VetoPlanOut, VetoStep

if TYPE_CHECKING:
    from val_scout.core.evidence import Rate

DECIDER_LEAST = 2  # series with a map left over before it is named


# follows the first-ban step: the part that was tested; a plan with no first ban is thin
def verdict(veto: VetoOut | None, *, meta: bool) -> VetoVerdict:
    if veto is None:
        return VetoVerdict.no_data
    if _next(veto, VetoAction.ban, set()) is None:
        return VetoVerdict.too_few
    return VetoVerdict.habit if meta else VetoVerdict.history


# the most frequent map of this action not used in an earlier step, 2+ series (the `usual` bar)
def _next(veto: VetoOut | None, action: VetoAction, used: set[str]) -> tuple[str, Rate] | None:
    field = "first_bans" if action == VetoAction.ban else "picks"
    rates = [(m.map, getattr(m, field)) for m in veto.maps if m.map not in used] if veto else []
    shown = sorted(
        (p for p in rates if not p[1].hidden and p[1].x >= DECIDER_LEAST),
        key=lambda p: (-p[1].x, p[0]),
    )
    return shown[0] if shown else None


# shortcut: the stored answers carry no series ids, so the two teams' deciders cannot be merged
# without counting their series against each other twice; the map with the most series for one
# team gives its own x/n. Merge by series id when the answers hold them.
def _decider(
    team: VetoOut | None, opponent: VetoOut | None, used: set[str]
) -> tuple[str, Rate] | None:
    found = [
        (m.map, m.decider)
        for veto in (team, opponent)
        for m in (veto.maps if veto else [])
        if m.map not in used and not m.decider.hidden and m.decider.x >= DECIDER_LEAST
    ]
    return min(found, key=lambda p: (-p[1].x, p[0])) if found else None


def _ban(*, meta: bool) -> VetoVerdict:
    return VetoVerdict.habit if meta else VetoVerdict.history


# each team's habit or history is decided by the window its own answer was read in
def compose(
    team: VetoOut | None,
    opponent: VetoOut | None,
    *,
    team_window: str,
    opponent_window: str,
) -> VetoPlanOut:
    tm, om = is_patch_window(team_window), is_patch_window(opponent_window)
    tv, ov = verdict(team, meta=tm), verdict(opponent, meta=om)
    wanted = [
        (VetoWho.team, VetoAction.ban, team, tv, _ban(meta=tm)),
        (VetoWho.opponent, VetoAction.ban, opponent, ov, _ban(meta=om)),
        (VetoWho.team, VetoAction.pick, team, tv, VetoVerdict.history),
        (VetoWho.opponent, VetoAction.pick, opponent, ov, VetoVerdict.history),
    ]
    order: list[VetoStep] = []
    for who, action, veto, state, shown in wanted:
        if state == VetoVerdict.no_data:
            continue
        found = _next(veto, action, {s.map for s in order if s.map})
        order.append(
            VetoStep(
                step=len(order) + 1,
                who=who,
                action=action,
                map=found[0] if found else None,
                rate=found[1] if found else None,
                verdict=shown if found else VetoVerdict.too_few,
            )
        )
    if found := _decider(team, opponent, {s.map for s in order if s.map}):
        order.append(
            VetoStep(
                step=len(order) + 1,
                who=VetoWho.both,
                action=VetoAction.decider,
                map=found[0],
                rate=found[1],
                verdict=VetoVerdict.history,
            )
        )
    return VetoPlanOut(
        team_verdict=tv,
        opponent_verdict=ov,
        team_window=team_window,
        opponent_window=opponent_window,
        order=order,
    )
