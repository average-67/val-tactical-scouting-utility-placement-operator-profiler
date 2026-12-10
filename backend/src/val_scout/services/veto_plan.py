# A plan is history from the two stored veto answers: no forecast, no count made here.

from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Unit, VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.veto import VetoOut, VetoPlanOut, VetoStep

DECIDER_LEAST = 2  # series with a map left over before it is named


def verdict(veto: VetoOut | None) -> VetoVerdict:
    if veto is None:
        return VetoVerdict.no_data
    return VetoVerdict.too_few if veto.thin else VetoVerdict.habit


def _usual(veto: VetoOut | None, action: VetoAction) -> tuple[str, Rate] | None:
    found = next((u for u in veto.usual if u.action == action), None) if veto else None
    return (found.map, found.rate) if found else None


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


# shortcut: no clash check between the two teams' maps (a pick the other bans), add on coach need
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
        if found := _usual(veto, action):
            order.append(
                VetoStep(
                    step=len(order) + 1,
                    who=who,
                    action=action,
                    map=found[0],
                    rate=found[1],
                    verdict=shown,
                )
            )
    if found := _decider(team, opponent, {s.map for s in order}):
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
