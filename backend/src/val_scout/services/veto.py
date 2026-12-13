# Vetoes use recorded steps, never assumptions; top bans repeat within events but not across them.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group
from val_scout.core.stats import shrink_mean
from val_scout.dao.build_schema import series_team, vetoes
from val_scout.schemas.enums import Unit, VetoAction
from val_scout.schemas.veto import VetoFollow, VetoMap, VetoOut, VetoUsual
from val_scout.services import rows
from val_scout.services.reads import per_run

if TYPE_CHECKING:
    from sqlalchemy import Connection

FOLLOW_PRIOR = 4  # series: weight of the team's overall pick share when ranking the rules
FOLLOWS = 5  # 'once X is out, they pick Y' rules listed
# (team ID or None, action, map) per step, in veto order
type Steps = list[tuple[str | None, str, str]]


@per_run
@cache
def series(conn: Connection) -> dict[tuple[str, str], list[Steps]]:
    k, st, v = rows.kept(conn), series_team.c, vetoes.c
    on = and_(st.series_id == k.c.series_id, st.team_id == k.c.team_id)
    query = (
        select(k.c.team_id, k.c.window, st.series_id)
        .distinct()
        .add_columns(st.started_at)
        .join_from(series_team, k, on)
        .order_by(k.c.team_id, k.c.window, st.started_at.desc(), st.series_id)
    )
    found = conn.execute(query).all()
    steps: dict[str, Steps] = defaultdict(list)
    order = (v.series_id, v.seq)
    for sid, team, action, m in conn.execute(
        select(v.series_id, v.team_id, v.action, v.map).order_by(*order)
    ):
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
            bans=Rate(x=banned[m], n=n, unit=Unit.series),
            picks=Rate(x=picked[m], n=n, unit=Unit.series),
            first_bans=Rate(x=first[m], n=n, unit=Unit.series),
            decider=Rate(x=left[m], n=n, unit=Unit.series),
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
        VetoFollow(gone=g, then=p, rate=Rate(x=k, n=gone_n[g], unit=Unit.series))
        for (g, p), k in pair_n.items()
        if k >= least and gone_n[g] >= base and k / gone_n[g] > picks[p] / picked_n
    ]

    # a small series count is shrunk towards the team's overall share of that pick before ranking
    def shrunk(f: VetoFollow) -> float:
        return shrink_mean(f.rate.x / f.rate.n, f.rate.n, picks[f.then] / picked_n, FOLLOW_PRIOR)

    return sorted(found, key=lambda f: (-shrunk(f), -f.rate.n, f.gone, f.then))[:FOLLOWS]


def usual(shown: list[VetoMap], least: int = 2) -> list[VetoUsual]:
    out: list[VetoUsual] = []
    bans = sorted(shown, key=lambda m: (-m.first_bans.x, m.map))
    if bans and bans[0].first_bans.x >= least:
        out.append(VetoUsual(action=VetoAction.ban, map=bans[0].map, rate=bans[0].first_bans))
    taken = {u.map for u in out}
    picks = sorted((m for m in shown if m.map not in taken), key=lambda m: (-m.picks.x, m.map))
    if picks and picks[0].picks.x >= least:
        out.append(VetoUsual(action=VetoAction.pick, map=picks[0].map, rate=picks[0].picks))
    return out


# None under two vetoed series: a share over one series is that series
def summarise(team: str, vetoed: list[Steps]) -> VetoOut | None:
    if not keep_group(len(vetoed)):
        return None
    shown = maps(team, vetoed)
    found = usual(shown)
    return VetoOut(maps=shown, after=follows(team, vetoed), usual=found, thin=not found)


def build(conn: Connection, team: str, window: str) -> VetoOut | None:
    return summarise(team, series(conn).get((team, window), []))
