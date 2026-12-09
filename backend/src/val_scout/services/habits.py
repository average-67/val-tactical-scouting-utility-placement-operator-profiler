# B3: the team's habits against the league, in one window, on one map or all maps.
#
# Which habits repeat comes from split-half tests on the data (a team's earlier games against its
# later games, and against its next event): docs/decisions.md, section 5. Every count adds up,
# so each is read once for every team, window, map and side; the league is the total minus the team.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, exists, func, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group
from val_scout.core.order import ranked
from val_scout.core.rules import EARLY, GUN_BUYS, HISTORY_ONLY, TRADE_WINDOW
from val_scout.dao.build_schema import comps, kills, plants, team_round
from val_scout.schemas.enums import HabitKey, Side, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection, FromClause, Select


SIDES = (Side.attacker, Side.defender)
# (team, window, map, side or "") -> (habit, "x" | "n") -> count; a comp count is ("comp", comp)
type Key = tuple[str, str, str, str]
type Counts = dict[Key, Counter[tuple[str, ...]]]
UNITS = {
    HabitKey.pace: Unit.rounds,
    HabitKey.trade: Unit.deaths,
    HabitKey.operator: Unit.rounds,
    HabitKey.post_plant: Unit.rounds,
    HabitKey.spacing: Unit.attackers,
    HabitKey.pistol: Unit.rounds,
}


def _count(cond: ColumnElement[bool]) -> ColumnElement[int]:
    return func.sum(cast(cond, Integer))


# the team's kept rounds with their window; each count is grouped by (team, window, map, side)
class Rounds:
    def __init__(self) -> None:
        self.k = rows.kept()
        tr = team_round.c
        self.keys = (self.k.c.team_id, self.k.c.window, self.k.c.map, tr.side, self.k.c.game_id)
        self.base = team_round.join(
            self.k, and_(tr.game_id == self.k.c.game_id, tr.team_id == self.k.c.team_id)
        )

    def grouped(self, joined: FromClause, *values: ColumnElement, where: tuple = ()) -> Select:
        return select(*self.keys, *values).select_from(joined).where(*where).group_by(*self.keys)


# Each row is one team-game on one side. A game counts as `seen` for a habit when the habit's
# count is above 0 on that map; the all-sides figure merges the two sides of a game first.
def _read(conn: Connection, query: Select, out: Counts, names: tuple[HabitKey, ...]) -> None:
    both: dict[tuple[str, str, str, str, HabitKey], list[int]] = defaultdict(lambda: [0, 0])
    for team, window, m, side, game, *values in conn.execute(query):
        for name, raw_x, raw_n in zip(names, values[::2], values[1::2], strict=True):
            x, n = int(raw_x or 0), int(raw_n or 0)
            merged = both[team, window, m, game, name]
            merged[0] += x
            merged[1] += n
            for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
                out[*key, side or ""][name, "x"] += x
                out[*key, side or ""][name, "n"] += n
                out[*key, side or ""][name, "seen_x"] += x > 0
                out[*key, side or ""][name, "seen_n"] += n > 0
    # a game's both-sides figure, for the habit counted on both sides (pistol)
    for (team, window, m, _, name), (x, n) in both.items():
        for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
            out[*key, "both"][name, "seen_x"] += x > 0
            out[*key, "both"][name, "seen_n"] += n > 0


# the first kill of each round, seconds after the buy phase
def _pace(r: Rounds) -> Select:
    tr, k = team_round.c, kills.c
    first = (
        select(k.game_id, k.round, func.min(k.t).label("t"))
        .where(k.t >= 0)
        .group_by(k.game_id, k.round)
        .subquery()
    )
    joined = r.base.join(first, and_(first.c.game_id == tr.game_id, first.c.round == tr.round))
    return r.grouped(joined, _count(first.c.t < EARLY), func.count())


# a death is traded when the killer dies to the victim's team within `TRADE_WINDOW` seconds
def _trade(r: Rounds) -> Select:
    tr = team_round.c
    death, revenge = kills.alias("death"), kills.alias("revenge")
    d, v = death.c, revenge.c
    traded = exists().where(
        v.game_id == d.game_id,
        v.round == d.round,
        v.victim_id == d.killer_id,
        v.killer_team == d.victim_team,
        v.t.between(d.t, d.t + TRADE_WINDOW),
    )
    on = and_(d.game_id == tr.game_id, d.round == tr.round, d.victim_team == tr.team_id)
    return r.grouped(r.base.join(death, on), _count(traded), func.count())


# gun rounds (half and full buys) with an Operator held after the buy: what the repeat test counted
def _operator(r: Rounds) -> Select:
    tr = team_round.c
    return r.grouped(r.base, _count(tr.operators > 0), func.count(), where=(tr.buy.in_(GUN_BUYS),))


# attack rounds with a plant: won after it, and attackers spread out of attackers alive at it
def _post_plant(r: Rounds) -> Select:
    tr, p = team_round.c, plants.c
    plant = (
        select(p.game_id, p.round, func.min(p.attackers_far).label("far"))
        .add_columns(func.min(p.attackers_alive).label("alive"))
        .group_by(p.game_id, p.round)
        .subquery()
    )
    joined = r.base.join(plant, and_(plant.c.game_id == tr.game_id, plant.c.round == tr.round))
    values = (_count(tr.won), func.count(), func.sum(plant.c.far), func.sum(plant.c.alive))
    return r.grouped(joined, *values, where=(tr.side == "attacker",))


def _pistol(r: Rounds) -> Select:
    tr = team_round.c
    return r.grouped(r.base, _count(tr.won), func.count(), where=(tr.buy == "pistol",))


# every count by (team, window, map, side), plus team "" for every team and map "" for every map;
# comps with side ""
@cache
def counts(conn: Connection) -> Counts:
    out: Counts = defaultdict(Counter)
    r = Rounds()
    _read(conn, _pace(r), out, (HabitKey.pace,))
    _read(conn, _trade(r), out, (HabitKey.trade,))
    _read(conn, _operator(r), out, (HabitKey.operator,))
    _read(conn, _post_plant(r), out, (HabitKey.post_plant, HabitKey.spacing))
    _read(conn, _pistol(r), out, (HabitKey.pistol,))
    k = r.k
    query = (
        select(k.c.team_id, k.c.window, k.c.map, comps.c.comp, func.count())
        .join_from(comps, k, and_(comps.c.game_id == k.c.game_id, comps.c.team_id == k.c.team_id))
        .group_by(k.c.team_id, k.c.window, k.c.map, comps.c.comp)
    )
    for team, window, m, comp, n in conn.execute(query):
        out[team, window, m, ""]["comp", comp] += n
        out[team, window, "", ""]["comp", comp] += n
        out["", window, m, ""]["comp", comp] += n
    return out


# the team's counts and every other team's, on the map or on all maps
def _sums(conn: Connection, team: str, window: str, map_name: str | None, side: str) -> tuple:
    c, key = counts(conn), (window, map_name or "", side)
    mine = c.get((team, *key), Counter())
    return mine, c.get(("", *key), Counter()) - mine


def _rate(c: Counter[tuple[str, ...]], key: HabitKey, seen: Counter) -> Rate:
    n = seen[key, "seen_n"]
    if keep_group(n):
        return Rate(x=c[key, "x"], n=c[key, "n"], unit=UNITS[key])
    return Rate(x=0, n=0, unit=UNITS[key], hidden=bool(n))


# `seen`: the maps where the count was above 0, of the maps with a sample; a sample of one map is
# that map (the floor), so it is left out
def seen_of(c: Counter, key: HabitKey) -> Rate:
    x, n = c[key, "seen_x"], c[key, "seen_n"]
    if keep_group(n):
        return Rate(x=x, n=n, unit=Unit.maps)
    return Rate(x=0, n=0, unit=Unit.maps, hidden=bool(n))


def _habit(
    key: HabitKey,
    side: Side | None,
    mine: Counter,
    league: Counter,
    seen: tuple[Counter, Counter] | None = None,
) -> Habit:
    own_seen, league_seen = seen if seen is not None else (mine, league)
    return Habit(
        key=key,
        side=side,
        rate=_rate(mine, key, own_seen),
        league=_rate(league, key, league_seen),
        seen=seen_of(own_seen, key),
        repeats=key not in HISTORY_ONLY,
        comp=None,
    )


# the team's most played five agents on the map; the league figure is the share of the league's
# most played comp there
def _comp(mine: Counter, league: Counter) -> Habit:
    def comps_of(c: Counter) -> dict[str, int]:
        return {k[1]: n for k, n in c.items() if k[0] == "comp"}

    own, others = comps_of(mine), comps_of(league)
    top = ranked(own, 1)
    rate = Rate(x=top[0][1] if top else 0, n=sum(own.values()), unit=Unit.maps)
    return Habit(
        key=HabitKey.comp,
        side=None,
        rate=rate,
        league=Rate(x=max(others.values(), default=0), n=sum(others.values()), unit=Unit.maps),
        seen=rate,
        repeats=HabitKey.comp not in HISTORY_ONLY,
        comp=top[0][0].split() if top else None,
    )


def build(conn: Connection, team: str, window: str, map_name: str | None = None) -> HabitsOut:
    out: list[Habit] = []
    for side in SIDES:
        mine, league = _sums(conn, team, window, map_name, side)
        out += [_habit(k, side, mine, league) for k in (HabitKey.pace, HabitKey.trade)]
        out.append(_habit(HabitKey.operator, side, mine, league))
    mine, league = _sums(conn, team, window, map_name, "attacker")
    out += [_habit(k, Side.attacker, mine, league) for k in (HabitKey.post_plant, HabitKey.spacing)]
    both = [_sums(conn, team, window, map_name, side) for side in SIDES]
    mine, league = sum((m for m, _ in both), Counter()), sum((lg for _, lg in both), Counter())
    seen = _sums(conn, team, window, map_name, "both")  # the sides merged per game
    out.append(_habit(HabitKey.pistol, None, mine, league, seen))
    if map_name:
        out.append(_comp(*_sums(conn, team, window, map_name, "")))
    return HabitsOut(habits=out)
