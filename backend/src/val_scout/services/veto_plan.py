# A plan is history from the two stored veto answers: no forecast, no count made here.

from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Unit, VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.veto import VetoOut, VetoPlanOut, VetoStep

DECIDER_LEAST = 2  # series with a map left over before it is named


def verdict(veto: VetoOut | None) -> VetoVerdict:
    if veto is None:
        return VetoVerdict.no_data
    return VetoVerdict.too_few if veto.thin else VetoVerdict.habit


# the most frequent map of this action not used in an earlier step, 2+ series (the `usual` bar)
def _next(veto: VetoOut | None, action: VetoAction, used: set[str]) -> tuple[str, Rate] | None:
    field = "first_bans" if action == VetoAction.ban else "picks"
    rates = [(m.map, getattr(m, field)) for m in veto.maps if m.map not in used] if veto else []
    shown = sorted(
        (p for p in rates if not p[1].hidden and p[1].x >= DECIDER_LEAST),
        key=lambda p: (-p[1].x, p[0]),
    )
    return shown[0] if shown else None


def _decider(
    team: VetoOut | None, opponent: VetoOut | None, used: set[str]
) -> tuple[str, Rate] | None:
    x: dict[str, int] = {}
    for veto in (team, opponent):
        for m in veto.maps if veto else []:
            if m.map not in used and not m.decider.hidden:
                x[m.map] = x.get(m.map, 0) + m.decider.x
    if not x:
        return None
    best = min(x, key=lambda m: (-x[m], m))
    total = sum(m.decider.n for v in (team, opponent) if v for m in v.maps[:1])
    return (best, Rate(x=x[best], n=total, unit=Unit.series)) if x[best] >= DECIDER_LEAST else None


def compose(team: VetoOut | None, opponent: VetoOut | None, *, meta: bool) -> VetoPlanOut:
    tv, ov = verdict(team), verdict(opponent)
    ban = VetoVerdict.habit if meta else VetoVerdict.history
    wanted = [
        (VetoWho.team, VetoAction.ban, team, tv, ban),
        (VetoWho.opponent, VetoAction.ban, opponent, ov, ban),
        (VetoWho.team, VetoAction.pick, team, tv, VetoVerdict.history),
        (VetoWho.opponent, VetoAction.pick, opponent, ov, VetoVerdict.history),
    ]
    order: list[VetoStep] = []
    for who, action, veto, state, shown in wanted:
        if state in {VetoVerdict.too_few, VetoVerdict.no_data}:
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
    return VetoPlanOut(team_verdict=tv, opponent_verdict=ov, order=order)
