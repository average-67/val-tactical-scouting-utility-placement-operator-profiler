from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.stats import shrink_mean
from val_scout.dao.reads.rounds import veto_steps
from val_scout.dao.reads.totals import side_choices
from val_scout.schemas.enums import Side, SuggestionAction, VetoAction
from val_scout.schemas.veto import VetoBoard, VetoFollow, VetoMap, VetoOut, VetoSide, VetoUsual
from val_scout.services.matches.slices import games_in

if TYPE_CHECKING:
    from val_scout.dao.reads.totals import SideChoice
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Slice

FOLLOW_PRIOR = 4
FOLLOWS = 5
type Steps = list[tuple[str | None, str, str]]


def series(store: Store, s: Slice) -> list[Steps]:
    newest = dict.fromkeys(g.series for g in reversed(games_in(store, s)))
    steps = veto_steps(store)
    return [steps[number] for number in newest if number in steps]


def maps(team: str, vetoed: list[Steps]) -> list[VetoMap]:
    n = len(vetoed)
    banned, picked, first, left = Counter(), Counter(), Counter(), Counter()
    for steps in vetoed:
        left.update(m for _, a, m in steps if a == VetoAction.decider)
        mine = [(a, m) for t, a, m in steps if t == team]
        banned.update({m for a, m in mine if a == VetoAction.ban})
        picked.update({m for a, m in mine if a == VetoAction.pick})
        if bans := [m for a, m in mine if a == VetoAction.ban]:
            first[bans[0]] += 1
    every = set(banned) | set(picked) | set(left)
    shown = sorted(every, key=lambda m: (-banned[m], -picked[m], -left[m], m))
    return [
        VetoMap(
            map=m,
            bans=Share(count=banned[m], total=n),
            picks=Share(count=picked[m], total=n),
            first_bans=Share(count=first[m], total=n),
            decider=Share(count=left[m], total=n),
        )
        for m in shown
    ]


def board(vetoed: list[Steps]) -> list[VetoBoard]:
    done = [steps for steps in vetoed if any(a == VetoAction.decider for _, a, _ in steps)]
    picked, left = Counter(), Counter()
    for steps in done:
        picked.update({m for _, a, m in steps if a == VetoAction.pick})
        left.update(m for _, a, m in steps if a == VetoAction.decider)
    shown = sorted(set(picked) | set(left), key=lambda m: (-picked[m], -left[m], m))
    return [
        VetoBoard(
            map=m,
            picked=Share(count=picked[m], total=len(done)),
            left=Share(count=left[m], total=len(done)),
        )
        for m in shown
    ]


def follows(team: str, vetoed: list[Steps], least: int = 2, base: int = 4) -> list[VetoFollow]:
    gone_n, pair_n, picks = Counter(), Counter(), Counter()
    for steps in vetoed:
        out: set[str] = set()
        for t, a, m in steps:
            if t == team and a == VetoAction.pick:
                gone_n.update(out)
                pair_n.update((g, m) for g in out)
                picks[m] += 1
                break
            out.add(m)
    picked_n = picks.total()
    found = [
        VetoFollow(
            gone=g,
            then=p,
            rate=Share(count=k, total=gone_n[g]),
        )
        for (g, p), k in pair_n.items()
        if k >= least and gone_n[g] >= base and k / gone_n[g] > picks[p] / picked_n
    ]

    def shrunk(f: VetoFollow) -> float:
        return shrink_mean(
            f.rate.count / f.rate.total, f.rate.total, picks[f.then] / picked_n, FOLLOW_PRIOR
        )

    return sorted(found, key=lambda f: (-shrunk(f), -f.rate.total, f.gone, f.then))[:FOLLOWS]


def usual(shown: list[VetoMap], least: int = 2) -> list[VetoUsual]:
    out: list[VetoUsual] = []
    bans = sorted(shown, key=lambda m: (-m.first_bans.count, m.map))
    if bans and bans[0].first_bans.count >= least:
        out.append(
            VetoUsual(
                action=SuggestionAction.ban,
                subject=bans[0].map,
                rate=bans[0].first_bans,
            )
        )
    taken = {u.subject for u in out}
    picks = sorted((m for m in shown if m.map not in taken), key=lambda m: (-m.picks.count, m.map))
    if picks and picks[0].picks.count >= least:
        out.append(
            VetoUsual(
                action=SuggestionAction.pick,
                subject=picks[0].map,
                rate=picks[0].picks,
            )
        )
    return out


def sides(team: str, choices: list[SideChoice]) -> list[VetoSide]:
    chosen, attacks = Counter(), Counter()
    for map_name, by, side in choices:
        by_us = by == team
        chosen[map_name, by_us] += 1
        attacks[map_name, by_us] += (side == Side.attacker) == by_us

    def share(name: str, *, ours: bool) -> Share:
        return Share(count=attacks[name, ours], total=chosen[name, ours])

    found = [
        VetoSide(map=name, chosen=share(name, ours=True), given=share(name, ours=False))
        for name in {name for name, _ in chosen}
    ]
    return sorted(found, key=lambda v: (-v.chosen.total - v.given.total, v.map))


def summarise(team: str, vetoed: list[Steps]) -> VetoOut | None:
    if not vetoed:
        return None
    shown = maps(team, vetoed)
    found = usual(shown)
    pool = sorted({m for _, _, m in vetoed[0]})
    return VetoOut(
        maps=shown, board=board(vetoed), after=follows(team, vetoed), usual=found, pool=pool
    )


def build(store: Store, s: Slice) -> VetoOut | None:
    found = summarise(s.team, series(store, s))
    played = {g.series for g in games_in(store, s)}
    choices = [c for number in played for c in side_choices(store).get(number, ())]
    return found and found.model_copy(update={"sides": sides(s.team, choices)})
