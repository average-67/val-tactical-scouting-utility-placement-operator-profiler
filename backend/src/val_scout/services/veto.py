# B2: the team's map bans and picks in one window, read from the recorded veto steps, never
# assumed. Within one event a team's earlier top ban came back in 54% of its later series (the
# league's top ban 26%); across events it does not hold: an event window is the habit, a wider one
# history.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group
from val_scout.dao.build_schema import series_team, vetoes
from val_scout.schemas.enums import Unit, VetoAction
from val_scout.schemas.veto import VetoFollow, VetoMap, VetoOut, VetoUsual
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

FOLLOWS = 5  # 'once X is out, they pick Y' rules listed
# (team ID or None, action, map) per step, in veto order
type Steps = list[tuple[str | None, str, str]]


# every team's vetoed series by window, newest first, with their steps
@cache
def series(conn: Connection) -> dict[tuple[str, str], list[Steps]]:
    k, st, v = rows.kept(), series_team.c, vetoes.c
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
    banned, picked, first = Counter(), Counter(), Counter()
    for steps in vetoed:
        mine = [(a, m) for t, a, m in steps if t == team]
        banned.update({m for a, m in mine if a == VetoAction.ban})
        picked.update({m for a, m in mine if a == VetoAction.pick})
        if bans := [m for a, m in mine if a == VetoAction.ban]:
            first[bans[0]] += 1
    shown = sorted(set(banned) | set(picked), key=lambda m: (-banned[m], -picked[m], m))
    return [
        VetoMap(
            map=m,
            bans=Rate(x=banned[m], n=n, unit=Unit.series),
            picks=Rate(x=picked[m], n=n, unit=Unit.series),
            first_bans=Rate(x=first[m], n=n, unit=Unit.series),
        )
        for m in shown
    ]


# A coach preps three or four maps by predicting the veto; these pairs are the rule they use.
# Not tested for repeat: history only, and only when X was out in at least `base` series and the
# pick beats its plain pick share.
def follows(team: str, vetoed: list[Steps], least: int = 2, base: int = 4) -> list[VetoFollow]:
    gone_n, pair_n = Counter(), Counter()
    for steps in vetoed:
        out: set[str] = set()
        for t, a, m in steps:
            if t == team and a == VetoAction.pick:
                gone_n.update(out)
                pair_n.update((g, m) for g in out)
                break
            out.add(m)
    picks = Counter(
        m for steps in vetoed for t, a, m in steps if t == team and a == VetoAction.pick
    )
    found = [
        VetoFollow(gone=g, then=p, rate=Rate(x=k, n=gone_n[g], unit=Unit.series))
        for (g, p), k in pair_n.items()
        if k >= least and gone_n[g] >= base and k / gone_n[g] > picks[p] / len(vetoed)
    ]
    return sorted(found, key=lambda f: (-f.rate.x / f.rate.n, -f.rate.n, f.gone, f.then))[:FOLLOWS]


# The team's usual own moves from the shares: the first ban it made most often, then the pick it
# made most often other than that map. Each needs 2+ series (`least`, as for `follows`); the order
# is count descending, then map name.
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
def build(conn: Connection, team: str, window: str) -> VetoOut | None:
    vetoed = series(conn).get((team, window), [])
    if not keep_group(len(vetoed)):
        return None
    shown = maps(team, vetoed)
    found = usual(shown)
    return VetoOut(maps=shown, after=follows(team, vetoed), usual=found, thin=not found)
