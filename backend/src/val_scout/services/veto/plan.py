from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.rules import DECIDER_LEAST, FIRST_BAN_LEAST, PICK_LEAST, STEP_LEAST
from val_scout.core.windows import is_patch_window
from val_scout.schemas.enums import VetoAction, VetoWho
from val_scout.schemas.veto import MapReadiness, VetoOut, VetoPlanOut, VetoStep

if TYPE_CHECKING:
    from val_scout.schemas.review import StoredReview


@dataclass(frozen=True)
class PlanWindow:
    key: str
    meta: bool


def _window(window: str | PlanWindow) -> tuple[str, bool]:
    if isinstance(window, PlanWindow):
        return window.key, window.meta
    return window, is_patch_window(window)


# the maps both teams' latest series had in rotation, else the one pool there is; None: any map
def _pool(team: VetoOut | None, opponent: VetoOut | None) -> set[str] | None:
    pools = [set(v.pool) for v in (team, opponent) if v and v.pool]
    return (pools[0] & pools[-1] or pools[0]) if pools else None


def _next(
    veto: VetoOut | None, action: VetoAction, used: set[str], pool: set[str] | None, least: int
) -> tuple[str, Share] | None:
    field = "first_bans" if action == VetoAction.ban else "picks"
    rates = (
        [(m.map, getattr(m, field)) for m in veto.maps if m.map not in used and _in(m.map, pool)]
        if veto
        else []
    )
    shown = sorted(
        (p for p in rates if p[1].count >= least),
        key=lambda p: (-p[1].count, p[0]),
    )
    return shown[0] if shown else None


# shortcut: the stored answers carry no series ids, so the two teams' deciders cannot be merged
# without counting their series against each other twice; the map with the most series for one
# team gives its own x/n. Merge by series id when the answers hold them.
def _decider(
    team: VetoOut | None,
    opponent: VetoOut | None,
    used: set[str],
    pool: set[str] | None,
    least: int,
) -> tuple[str, Share] | None:
    found = [
        (m.map, m.decider)
        for veto in (team, opponent)
        for m in (veto.maps if veto else [])
        if m.map not in used and _in(m.map, pool) and m.decider.count >= least
    ]
    return min(found, key=lambda p: (-p[1].count, p[0])) if found else None


# the map one step points to once the maps really taken before it (`gone`) are known
def call(
    who: VetoWho,
    action: VetoAction,
    team: VetoOut | None,
    opponent: VetoOut | None,
    gone: set[str],
) -> str | None:
    pool = _pool(team, opponent)
    if action == VetoAction.decider:
        found = _decider(team, opponent, gone, pool, STEP_LEAST)
    else:
        found = _next(team if who == VetoWho.team else opponent, action, gone, pool, STEP_LEAST)
    return found[0] if found else None


# the team's stored sheet lines per map: held and all, for the pool maps (else every reviewed map)
def readiness(review: StoredReview | None, pool: set[str] | None) -> list[MapReadiness]:
    held: dict[str, list[int]] = {} if pool is None else {m: [0, 0] for m in pool}
    for series in review.series if review else []:
        for line in series.lines:
            if pool is None or line.map in pool:
                found = held.setdefault(line.map, [0, 0])
                found[0] += line.held
                found[1] += 1
    return [
        MapReadiness(map=m, lines_held=Share(count=x, total=n))
        for m, (x, n) in sorted(held.items(), key=lambda p: (-p[1][1], p[0]))
    ]


def _in(name: str, pool: set[str] | None) -> bool:
    return pool is None or name in pool


# `gone`: the maps taken in the veto so far, in order: their steps are over, so none is called again
# each team's habit or history is decided by the window its own answer was read in
def compose(  # noqa: PLR0913 (one more keyword: the stored review)
    team: VetoOut | None,
    opponent: VetoOut | None,
    *,
    team_window: str | PlanWindow,
    opponent_window: str | PlanWindow,
    gone: tuple[str, ...] = (),
    review: StoredReview | None = None,
) -> VetoPlanOut:
    team_window, _ = _window(team_window)
    opponent_window, _ = _window(opponent_window)
    wanted = [
        (VetoWho.team, VetoAction.ban, team),
        (VetoWho.opponent, VetoAction.ban, opponent),
        (VetoWho.team, VetoAction.pick, team),
        (VetoWho.opponent, VetoAction.pick, opponent),
    ]
    pool = _pool(team, opponent)
    order: list[VetoStep] = []
    out_of_pool = set(gone)
    done = min(sum(_in(m, pool) for m in out_of_pool), len(wanted))
    for who, action, veto in wanted[done:]:
        if veto is None:
            continue
        least = FIRST_BAN_LEAST if action == VetoAction.ban else PICK_LEAST
        found = _next(veto, action, out_of_pool | {s.map for s in order if s.map}, pool, least)
        order.append(
            VetoStep(
                step=done + len(order) + 1,
                who=who,
                action=action,
                map=found[0] if found else None,
                rate=found[1] if found else None,
            )
        )
    used = out_of_pool | {s.map for s in order if s.map}
    if found := _decider(team, opponent, used, pool, DECIDER_LEAST):
        order.append(
            VetoStep(
                step=done + len(order) + 1,
                who=VetoWho.both,
                action=VetoAction.decider,
                map=found[0],
                rate=found[1],
            )
        )
    return VetoPlanOut(
        team_window=team_window,
        opponent_window=opponent_window,
        gone=list(dict.fromkeys(gone)),
        order=order,
        readiness=readiness(review, pool),
    )
