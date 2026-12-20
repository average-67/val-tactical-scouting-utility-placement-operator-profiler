# Vetoes use recorded steps, never assumptions; top bans repeat within events but not across them.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.stats import shrink_mean
from val_scout.dao.build_reads import vetoes as veto_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import SuggestionAction, VetoAction
from val_scout.schemas.veto import VetoBoard, VetoFollow, VetoMap, VetoOut, VetoUsual
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

FOLLOW_PRIOR = 4  # series: weight of the team's overall pick share when ranking the rules
FOLLOWS = 5  # 'once X is out, they pick Y' rules listed
# (team ID or None, action, map) per step, in veto order
type Steps = list[tuple[str | None, str, str]]


@per_run
@cache
def series(conn: Connection) -> dict[tuple[str, str], list[Steps]]:
    found = veto_reads.window_series(conn, rows.kept(conn))
    steps: dict[str, Steps] = defaultdict(list)
    for sid, team, action, m in veto_reads.steps(conn):
        steps[sid].append((team, action, m))
    out: dict[tuple[str, str], list[Steps]] = defaultdict(list)
    for team, window, sid, _ in found:
        if steps.get(sid):
            out[team, window].append(steps[sid])
    return out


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


# Series run to the end (a decider step); the board counts what was picked and what was left.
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


# These veto pairs have not been tested for repeat and are history only.
def follows(team: str, vetoed: list[Steps], least: int = 2, base: int = 4) -> list[VetoFollow]:
    gone_n, pair_n, picked_n = Counter(), Counter(), 0
    for steps in vetoed:
        out: set[str] = set()
        for t, a, m in steps:
            if t == team and a == VetoAction.pick:
                gone_n.update(out)
                pair_n.update((g, m) for g in out)
                picked_n += 1
                break
            out.add(m)
    picks = Counter(
        m for steps in vetoed for t, a, m in steps if t == team and a == VetoAction.pick
    )
    found = [
        VetoFollow(
            gone=g,
            then=p,
            rate=Share(count=k, total=gone_n[g]),
        )
        for (g, p), k in pair_n.items()
        if k >= least and gone_n[g] >= base and k / gone_n[g] > picks[p] / picked_n
    ]

    # a small series count is shrunk towards the team's overall share of that pick before ranking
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


# None without a vetoed series
def summarise(team: str, vetoed: list[Steps]) -> VetoOut | None:
    if not vetoed:
        return None
    shown = maps(team, vetoed)
    found = usual(shown)
    # the newest series comes first: its maps are the active pool
    pool = sorted({m for _, _, m in vetoed[0]})
    return VetoOut(
        maps=shown, board=board(vetoed), after=follows(team, vetoed), usual=found, pool=pool
    )


def build(conn: Connection, team: str, window: str) -> VetoOut | None:
    return summarise(team, series(conn).get((team, window), []))
