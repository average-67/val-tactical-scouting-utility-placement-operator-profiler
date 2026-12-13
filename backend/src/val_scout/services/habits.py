# Repeating habits come from split-half and next-event tests: docs/decisions.md, section 5.
# Additive counts let the league be computed as the total minus the team.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, exists, func, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group
from val_scout.core.order import ranked
from val_scout.core.rules import EARLY, GUN_BUYS, HISTORY_ONLY, TRADE_WINDOW
from val_scout.core.windows import ALL
from val_scout.dao.build_schema import comps, kills, plants, team_round
from val_scout.schemas.enums import HabitKey, Side, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.services import rows
from val_scout.services.reads import per_run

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


class Rounds:
    def __init__(self, conn: Connection) -> None:
        self.k = rows.kept(conn)
        tr = team_round.c
        self.keys = (self.k.c.team_id, self.k.c.window, self.k.c.map, tr.side, self.k.c.game_id)
        self.base = team_round.join(
            self.k, and_(tr.game_id == self.k.c.game_id, tr.team_id == self.k.c.team_id)
        )

    def grouped(self, joined: FromClause, *values: ColumnElement, where: tuple = ()) -> Select:
        return select(*self.keys, *values).select_from(joined).where(*where).group_by(*self.keys)


# `seen_x` and `seen_n` count games with positive numerator and denominator; merge sides for both.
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
    # Pistol is counted on both sides, but each game must be counted only once.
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


# The repeat test counted Operators held after the buy in half and full buys.
def _operator(r: Rounds) -> Select:
    tr = team_round.c
    return r.grouped(r.base, _count(tr.operators > 0), func.count(), where=(tr.buy.in_(GUN_BUYS),))


# Spacing is attackers spread out of attackers alive at the plant.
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


def _queries(r: Rounds) -> list[tuple[Select, tuple[HabitKey, ...]]]:
    return [
        (_pace(r), (HabitKey.pace,)),
        (_trade(r), (HabitKey.trade,)),
        (_operator(r), (HabitKey.operator,)),
        (_post_plant(r), (HabitKey.post_plant, HabitKey.spacing)),
        (_pistol(r), (HabitKey.pistol,)),
    ]


# habit -> (team, game, map, side, x, n) over all games: the repeat tests split them by date
def per_game(conn: Connection) -> dict[HabitKey, list[tuple[str, str, str, str, int, int]]]:
    out = defaultdict(list)
    r = Rounds(conn)
    for query, names in _queries(r):
        for team, _, m, side, game, *values in conn.execute(query.where(r.k.c.window == ALL)):
            for name, x, n in zip(names, values[::2], values[1::2], strict=True):
                out[name].append((team, game, m, side, int(x or 0), int(n or 0)))
    return out


# Empty team or map keys denote totals; comps use an empty side.
@per_run
@cache
def counts(conn: Connection) -> Counts:
    out: Counts = defaultdict(Counter)
    r = Rounds(conn)
    for query, names in _queries(r):
        _read(conn, query, out, names)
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


def _sums(conn: Connection, team: str, window: str, map_name: str | None, side: str) -> tuple:
    c, key = counts(conn), (window, map_name or "", side)
    at = (rows.league_window(conn, team, window), *key[1:])
    return c.get((team, *key), Counter()), c.get(("", *at), Counter()) - c.get(
        (team, *at), Counter()
    )


def _rate(c: Counter[tuple[str, ...]], key: HabitKey, seen: Counter) -> Rate:
    n = seen[key, "seen_n"]
    if keep_group(n):
        return Rate(x=c[key, "x"], n=c[key, "n"], unit=UNITS[key])
    return Rate(x=0, n=0, unit=UNITS[key], hidden=bool(n))


# A one-map sample identifies that map, so the privacy floor hides it.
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


# The league figure uses its own most played comp, not the team's.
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
