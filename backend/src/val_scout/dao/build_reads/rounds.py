# Round-level reads of the kept maps: habits, records, players, Operator and weapon holds. `k` is
# the kept table; each read returns the rows of its query for the service to fold.

from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, distinct, exists, func, or_, select

from val_scout.core.rules import (
    EARLY,
    EARLY_CAST_SECONDS,
    FOLLOW_RADIUS,
    FOLLOW_SECONDS,
    GUN_BUYS,
    INITIATORS,
    LIGHT_LOADOUT,
    REGULATION_ROUNDS,
    ROUND_SECONDS,
    TRADE_WINDOW,
)
from val_scout.core.windows import ALL
from val_scout.dao.build_reads.sources import (
    casts,
    comps,
    game_team,
    kills,
    loadouts,
    plants,
    series_team,
    team_round,
)
from val_scout.schemas.enums import HabitKey

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import (
        ColumnElement,
        Connection,
        CursorResult,
        FromClause,
        Select,
        Subquery,
        Table,
    )

    from val_scout.schemas.enums import LeagueWeapon, Weapon


def _count(cond: ColumnElement[bool]) -> ColumnElement[int]:
    return func.sum(cast(cond, Integer))


class _Rounds:
    def __init__(self, k: Table) -> None:
        self.k = k
        tr = team_round.c
        self.keys = (k.c.team_id, k.c.window, k.c.map, tr.side, k.c.game_id)
        self.base = team_round.join(k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))

    def grouped(self, joined: FromClause, *values: ColumnElement, where: tuple = ()) -> Select:
        return select(*self.keys, *values).select_from(joined).where(*where).group_by(*self.keys)


# the first kill of each round, seconds after the buy phase
def _pace(r: _Rounds) -> Select:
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
def _trade(r: _Rounds) -> Select:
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
def _operator(r: _Rounds) -> Select:
    tr = team_round.c
    return r.grouped(r.base, _count(tr.operators > 0), func.count(), where=(tr.buy.in_(GUN_BUYS),))


# Spacing is attackers spread out of attackers alive at the plant.
def _post_plant(r: _Rounds) -> Select:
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


def _pistol(r: _Rounds) -> Select:
    tr = team_round.c
    return r.grouped(r.base, _count(tr.won), func.count(), where=(tr.buy == "pistol",))


# the round after a lost pistol (the team's pistol round, one round earlier): a loadout of
# LIGHT_LOADOUT or more is a light buy, the team does not save
def _light_buy(r: _Rounds) -> Select:
    tr, earlier = team_round.c, team_round.alias("lost")
    lost = earlier.c
    on = and_(
        lost.game_id == tr.game_id,
        lost.team_id == tr.team_id,
        lost.round == tr.round - 1,
        lost.buy == "pistol",
        lost.won.is_(False),
    )
    joined = r.base.join(earlier, on)
    return r.grouped(
        joined, _count(tr.loadout >= LIGHT_LOADOUT), func.count(), where=(tr.loadout.is_not(None),)
    )


# casts after the buy phase in the first seconds
def _utility(r: _Rounds) -> Select:
    c, k = casts.c, r.k.c
    keys = (k.team_id, k.window, k.map, c.side, k.game_id)
    on = and_(c.game_id == k.game_id, c.team_id == k.team_id)
    return (
        select(*keys, _count(c.t < EARLY_CAST_SECONDS), func.count())
        .select_from(casts.join(r.k, on))
        .where(c.t.between(0, ROUND_SECONDS), c.ability.is_not(None))
        .group_by(*keys)
    )


def _queries(r: _Rounds) -> list[tuple[Select, tuple[HabitKey, ...]]]:
    return [
        (_pace(r), (HabitKey.pace,)),
        (_trade(r), (HabitKey.trade,)),
        (_operator(r), (HabitKey.operator_gun_buys,)),
        (_post_plant(r), (HabitKey.post_plant, HabitKey.spacing)),
        (_pistol(r), (HabitKey.pistol,)),
        (_light_buy(r), (HabitKey.light_buy,)),
        (_utility(r), (HabitKey.utility_5,)),
    ]


# the light-buy rows alone, every kept window: (team, window, map, side, game, x, n)
def light_buy_rows(conn: Connection, k: Table) -> CursorResult:
    return conn.execute(_light_buy(_Rounds(k)))


# each habit's rows (team, window, map, side, game, then x and n per habit), one query at a time:
# read one to its end before taking the next
def habit_rows(
    conn: Connection, k: Table, *, all_window: bool = False
) -> Iterator[tuple[tuple[HabitKey, ...], CursorResult]]:
    for query, names in _queries(_Rounds(k)):
        yield names, conn.execute(query.where(k.c.window == ALL) if all_window else query)


def comp_counts(conn: Connection, k: Table) -> CursorResult:
    query = (
        select(k.c.team_id, k.c.window, k.c.map, comps.c.comp, func.count())
        .join_from(comps, k, and_(comps.c.game_id == k.c.game_id, comps.c.team_id == k.c.team_id))
        .group_by(k.c.team_id, k.c.window, k.c.map, comps.c.comp)
    )
    return conn.execute(query)


def map_counts(conn: Connection, k: Table) -> CursorResult:
    query = select(k.c.team_id, k.c.window, k.c.map, func.count()).group_by(
        k.c.team_id, k.c.window, k.c.map
    )
    return conn.execute(query)


def map_records(conn: Connection, k: Table) -> CursorResult:
    keys = (k.c.team_id, k.c.window, k.c.map)
    query = select(*keys, func.sum(cast(k.c.won, Integer)), func.count()).group_by(*keys)
    return conn.execute(query)


def round_records(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    keys = (k.c.team_id, k.c.window, k.c.map)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(team_round, k, on)
        .group_by(*keys)
    )
    return conn.execute(query)


def side_records(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    keys = (k.c.team_id, k.c.window, tr.side)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(team_round, k, on)
        .group_by(*keys)
    )
    return conn.execute(query)


def buy_records(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    keys = (k.c.team_id, k.c.window, tr.buy)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(team_round, k, on)
        .group_by(*keys)
    )
    return conn.execute(query)


def buy_matchups(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    other = team_round.alias("opp")
    opp = other.c
    keys = (k.c.team_id, k.c.window, tr.buy, opp.buy)
    query = (
        select(*keys, _count(tr.won), func.count())
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .join(
            other,
            and_(opp.game_id == tr.game_id, opp.round == tr.round, opp.team_id != tr.team_id),
        )
        .where(tr.round <= REGULATION_ROUNDS, tr.buy != "pistol", opp.buy != "pistol")
        .group_by(*keys)
    )
    return conn.execute(query)


def pistol_chains(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    first, second = team_round.alias("first"), team_round.alias("second")
    keys = (k.c.team_id, k.c.window, tr.won, first.c.won, second.c.won)
    query = (
        select(*keys, func.count())
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .join(
            first,
            and_(
                first.c.game_id == tr.game_id,
                first.c.team_id == tr.team_id,
                first.c.round == tr.round + 1,
            ),
            isouter=True,
        )
        .join(
            second,
            and_(
                second.c.game_id == tr.game_id,
                second.c.team_id == tr.team_id,
                second.c.round == tr.round + 2,
            ),
            isouter=True,
        )
        .where(tr.buy == "pistol", tr.round <= REGULATION_ROUNDS)
        .group_by(*keys)
    )
    return conn.execute(query)


def series_records(conn: Connection, k: Table) -> CursorResult:
    st = series_team.c
    on = and_(st.series_id == k.c.series_id, st.team_id == k.c.team_id)
    series_won = func.count(distinct(st.series_id)).filter(st.won)
    query = (
        select(k.c.team_id, k.c.window, series_won, func.count(distinct(st.series_id)))
        .join_from(series_team, k, on)
        .group_by(k.c.team_id, k.c.window)
    )
    return conn.execute(query)


def player_maps(conn: Connection, k: Table) -> CursorResult:
    lo, gt = loadouts.c, game_team.c
    query = (
        select(lo.team_id, k.c.window, lo.player_id, lo.agent, lo.game_id, k.c.map, gt.started_at)
        .distinct()
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .join(game_team, and_(gt.game_id == lo.game_id, gt.team_id == lo.team_id))
    )
    return conn.execute(query)


# Player-rounds of the kept maps by player and agent, and those the player was killed in; with a
# weapon, only the rounds he held it at the end of the buy phase.
def player_survival(conn: Connection, k: Table, weapon: Weapon | None = None) -> CursorResult:
    lo, kl = loadouts.c, kills.c
    died = exists().where(
        kl.game_id == lo.game_id, kl.round == lo.round, kl.victim_id == lo.player_id
    )
    keys = (lo.team_id, k.c.window, lo.player_id, lo.agent)
    query = (
        select(*keys, func.count(), _count(died))
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(lo.agent.is_not(None), *([lo.sniper == weapon] if weapon else []))
        .group_by(*keys)
    )
    return conn.execute(query)


def held_rounds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    tr, lo = team_round.c, loadouts.c
    held = exists().where(
        lo.game_id == tr.game_id,
        lo.round == tr.round,
        lo.team_id == tr.team_id,
        lo.sniper == weapon,
    )
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side, tr.buy)
    query = (
        select(*keys, func.count(), _count(held), _count(tr.won), _count(and_(held, tr.won)))
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .group_by(*keys)
    )
    return conn.execute(query)


def holders(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo = loadouts.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.game_id, lo.player_id)
    query = (
        select(*keys, func.count())
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(lo.sniper == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


def holder_agents(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, tr = loadouts.c, team_round.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.agent)
    query = (
        select(*keys, func.count(), func.count(lo.game_id.distinct()))
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        # only rounds the team round table has, the same rounds `held_rounds` counts
        .join(
            team_round,
            and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id),
        )
        .where(lo.sniper == weapon, lo.agent.is_not(None))
        .group_by(*keys)
    )
    return conn.execute(query)


# Rounds a player (on an agent) held the weapon, by the round's side and buy, and those won.
def holder_rounds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, tr = loadouts.c, team_round.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.player_id, lo.agent, tr.side, tr.buy)
    query = (
        select(*keys, func.count(), _count(tr.won))
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .join(
            team_round,
            and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id),
        )
        .where(lo.sniper == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


# A duel is the round's first kill with a holder as killer or victim.
def openings(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, kl = loadouts.c, kills.c
    order = func.row_number().over(
        partition_by=(kl.game_id, kl.round), order_by=(kl.t, kl.killer_id, kl.victim_id)
    )
    ranked_kills = select(kl.game_id, kl.round, kl.killer_id, kl.victim_id, order.label("at"))
    ranked_kills = ranked_kills.where(kl.t >= 0).subquery()
    f = ranked_kills.c
    on = and_(
        f.game_id == lo.game_id,
        f.round == lo.round,
        f.at == 1,
        or_(f.killer_id == lo.player_id, f.victim_id == lo.player_id),
    )
    query = (
        select(k.c.team_id, k.c.window, k.c.map, func.count(), _count(f.killer_id == lo.player_id))
        .join_from(loadouts, ranked_kills, on)
        .join(k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(lo.sniper == weapon)
        .group_by(k.c.team_id, k.c.window, k.c.map)
    )
    return conn.execute(query)


# The same duels by the holder: a player on an agent, the first kills he made or took.
def holder_openings(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, kl = loadouts.c, kills.c
    order = func.row_number().over(
        partition_by=(kl.game_id, kl.round), order_by=(kl.t, kl.killer_id, kl.victim_id)
    )
    ranked_kills = select(kl.game_id, kl.round, kl.killer_id, kl.victim_id, order.label("at"))
    ranked_kills = ranked_kills.where(kl.t >= 0).subquery()
    f = ranked_kills.c
    on = and_(
        f.game_id == lo.game_id,
        f.round == lo.round,
        f.at == 1,
        or_(f.killer_id == lo.player_id, f.victim_id == lo.player_id),
    )
    keys = (k.c.team_id, k.c.window, k.c.map, lo.player_id, lo.agent)
    query = (
        select(*keys, func.count(), _count(f.killer_id == lo.player_id))
        .join_from(loadouts, ranked_kills, on)
        .join(k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(lo.sniper == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


def pickup_rounds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, kl = loadouts.c, kills.c
    same = and_(lo.game_id == kl.game_id, lo.round == kl.round, lo.player_id == kl.killer_id)
    # a killer with no loadout row is an unknown state, not a player with no Operator
    picks = exists().where(same) & ~exists().where(same, lo.sniper == weapon)
    located = and_(kl.kx.is_not(None), kl.ky.is_not(None), kl.t >= 0)
    keys = (k.c.team_id, k.c.window, k.c.map, kl.game_id, kl.round)
    query = (
        select(*keys, func.count(), _count(picks), _count(and_(picks, located)))
        .join_from(kills, k, and_(kl.game_id == k.c.game_id, kl.killer_team == k.c.team_id))
        .where(kl.weapon == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


# one weapon's league totals in the all window: rounds, held, won, held and won
def weapon_league(conn: Connection, k: Table, weapon: LeagueWeapon) -> tuple:
    tr, lo = team_round.c, loadouts.c
    held = exists().where(
        lo.game_id == tr.game_id,
        lo.round == tr.round,
        lo.team_id == tr.team_id,
        ("," + lo["items"] + ",").like(f"%,{weapon},%"),
    )
    query = (
        select(
            func.count(),
            func.sum(cast(held, Integer)),
            func.sum(cast(tr.won, Integer)),
            func.sum(cast(and_(held, tr.won), Integer)),
        )
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(k.c.window == ALL)
    )
    return conn.execute(query).one()


# Initiator casts after the buy phase with whether a teammate's kill followed: within
# FOLLOW_SECONDS, the victim within FOLLOW_RADIUS of the caster. `columns` groups the result
# (the caster's player and ability come first), `join` ties the casts to the kept units.
def _follow_up(join: FromClause, *columns: ColumnElement) -> Select:
    c, k = casts.c, kills.alias("follow").c
    followed = exists().where(
        k.game_id == c.game_id,
        k.round == c.round,
        k.killer_team == c.team_id,
        k.t.between(c.t, c.t + FOLLOW_SECONDS),
        (k.vx - c.x) * (k.vx - c.x) + (k.vy - c.y) * (k.vy - c.y) <= FOLLOW_RADIUS**2,
    )
    return (
        select(*columns, c.player_id, c.ability, _count(followed), func.count())
        .select_from(join)
        .where(
            c.t.between(0, ROUND_SECONDS),
            c.x.is_not(None),
            c.ability.is_not(None),
            c.agent.in_(INITIATORS),
            c.slot != "ULTIMATE",
        )
        .group_by(*columns, c.player_id, c.ability)
    )


# (team, window, map, player, ability, followed up, casts) over every kept window
def follow_ups(conn: Connection, k: Table) -> CursorResult:
    c = casts.c
    on = and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id)
    return conn.execute(_follow_up(casts.join(k, on), k.c.team_id, k.c.window, k.c.map))


# (game, team, player, ability, followed up, casts) per kept map, `u` the all-window units
def follow_up_games(conn: Connection, u: Subquery) -> CursorResult:
    c = casts.c
    on = and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id)
    return conn.execute(_follow_up(casts.join(u, on), c.game_id, c.team_id))
