# Round-level reads of the kept maps: habits, records, players, Operator and weapon holds. `k` is
# the kept table; each read returns the rows of its query for the service to fold.

from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, case, cast, distinct, exists, func, literal, or_, select

from val_scout.core.abilities import names_of
from val_scout.core.rules import (
    DUEL_FLASH_SECONDS,
    EARLY,
    EARLY_CAST_SECONDS,
    GUN_BUYS,
    HALF_ROUNDS,
    LATE_MAP,
    LIGHT_LOADOUT,
    PLANT_EARLY,
    REGULATION_ROUNDS,
    ROUND_SECONDS,
    TRADE_WINDOW,
)
from val_scout.core.weapons import PRIMARY_TIERS, WeaponTier, tier_weapons
from val_scout.core.windows import ALL
from val_scout.dao.build_reads.sources import (
    casts,
    comps,
    detail_games,
    detail_team_round,
    game_team,
    kills,
    loadouts,
    plants,
    series_team,
    team_round,
    vetoes,
)
from val_scout.schemas.enums import BuyKind, HabitKey, VetoAction

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import (
        ColumnElement,
        Connection,
        CursorResult,
        FromClause,
        Select,
        Table,
    )

    from val_scout.schemas.enums import Weapon


def _count(cond: ColumnElement[bool]) -> ColumnElement[int]:
    return func.sum(cast(cond, Integer))


class _Rounds:
    def __init__(self, k: Table) -> None:
        self.k = k
        tr = detail_team_round.c
        self.keys = (k.c.team_id, k.c.window, k.c.map, tr.side, k.c.game_id)
        self.base = detail_team_round.join(
            k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
        )

    def grouped(self, joined: FromClause, *values: ColumnElement, where: tuple = ()) -> Select:
        return select(*self.keys, *values).select_from(joined).where(*where).group_by(*self.keys)


# the first kill of each round, seconds after the buy phase
def _pace(r: _Rounds) -> Select:
    tr, k = detail_team_round.c, kills.c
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
    tr = detail_team_round.c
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
    tr = detail_team_round.c
    return r.grouped(r.base, _count(tr.operators > 0), func.count(), where=(tr.buy.in_(GUN_BUYS),))


# Spacing is attackers spread out of attackers alive at the plant.
def _post_plant(r: _Rounds) -> Select:
    tr, p = detail_team_round.c, plants.c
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
    tr = detail_team_round.c
    return r.grouped(r.base, _count(tr.won), func.count(), where=(tr.buy == "pistol",))


# the round after a lost pistol (the team's pistol round, one round earlier): a loadout of
# LIGHT_LOADOUT or more is a light buy, the team does not save
def _light_buy(r: _Rounds) -> Select:
    tr, earlier = detail_team_round.c, detail_team_round.alias("lost")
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


# the round after a won pistol (the team's pistol round, one round earlier): its buy and result.
# Each pair is (count, rounds); the rounds are the same in all four.
PLANT_EARLY_KEY = "plant_early"
BONUS = ("bonus_eco", "bonus_half", "bonus_full", "bonus_won")


def _bonus(r: _Rounds) -> Select:
    tr, earlier = detail_team_round.c, detail_team_round.alias("won")
    pistol = earlier.c
    on = and_(
        pistol.game_id == tr.game_id,
        pistol.team_id == tr.team_id,
        pistol.round == tr.round - 1,
        pistol.buy == "pistol",
        pistol.won.is_(True),
    )
    values = [
        x
        for cond in (*(tr.buy == b for b in ("eco", "half", "full")), tr.won)
        for x in (_count(cond), func.count())
    ]
    return r.grouped(r.base.join(earlier, on), *values)


# attack rounds with a plant before PLANT_EARLY seconds, of the team's attack rounds
def _plant_early(r: _Rounds) -> Select:
    tr, p = detail_team_round.c, plants.c
    plant = (
        select(p.game_id, p.round, func.min(p.t).label("t")).group_by(p.game_id, p.round).subquery()
    )
    on = and_(plant.c.game_id == tr.game_id, plant.c.round == tr.round)
    joined = r.base.outerjoin(plant, on)
    return r.grouped(
        joined, _count(plant.c.t < PLANT_EARLY), func.count(), where=(tr.side == "attacker",)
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


def _queries(r: _Rounds) -> list[tuple[Select, tuple[str, ...]]]:
    return [
        (_pace(r), (HabitKey.pace,)),
        (_trade(r), (HabitKey.trade,)),
        (_operator(r), (HabitKey.operator_gun_buys,)),
        (_post_plant(r), (HabitKey.post_plant, HabitKey.spacing)),
        (_pistol(r), (HabitKey.pistol,)),
        (_light_buy(r), (HabitKey.light_buy,)),
        (_utility(r), (HabitKey.utility_5,)),
        (_bonus(r), BONUS),
        (_plant_early(r), (PLANT_EARLY_KEY,)),
    ]


# the light-buy rows alone, every kept window: (team, window, map, side, game, x, n)
def light_buy_rows(conn: Connection, k: Table) -> CursorResult:
    return conn.execute(_light_buy(_Rounds(k)))


# each habit's rows (team, window, map, side, game, then x and n per habit), one query at a time:
# read one to its end before taking the next
def habit_rows(
    conn: Connection, k: Table, *, all_window: bool = False
) -> Iterator[tuple[tuple[str, ...], CursorResult]]:
    for query, names in _queries(_Rounds(k)):
        yield names, conn.execute(query.where(k.c.window == ALL) if all_window else query)


def comp_counts(conn: Connection, k: Table) -> CursorResult:
    query = (
        select(k.c.team_id, k.c.window, k.c.map, comps.c.comp, func.count())
        .join_from(comps, k, and_(comps.c.game_id == k.c.game_id, comps.c.team_id == k.c.team_id))
        .group_by(k.c.team_id, k.c.window, k.c.map, comps.c.comp)
    )
    return conn.execute(query)


# kept maps with round detail only: the maps the detail features count
def map_counts(conn: Connection, k: Table) -> CursorResult:
    query = (
        select(k.c.team_id, k.c.window, k.c.map, func.count())
        .where(k.c.game_id.in_(select(detail_games.c.game_id)))
        .group_by(k.c.team_id, k.c.window, k.c.map)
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
    tr = detail_team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    keys = (k.c.team_id, k.c.window, tr.buy)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(detail_team_round, k, on)
        .group_by(*keys)
    )
    return conn.execute(query)


# rounds per team, window, side and buy, pistol rounds and rounds without a buy left out
def side_buys(conn: Connection, k: Table) -> CursorResult:
    tr = detail_team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    keys = (k.c.team_id, k.c.window, tr.side, tr.buy)
    query = (
        select(*keys, func.count())
        .join_from(detail_team_round, k, on)
        .where(tr.buy.is_not(None), tr.buy != BuyKind.pistol)
        .group_by(*keys)
    )
    return conn.execute(query)


def pistol_chains(conn: Connection, k: Table) -> CursorResult:
    tr = detail_team_round.c
    first, second = detail_team_round.alias("first"), detail_team_round.alias("second")
    keys = (k.c.team_id, k.c.window, tr.won, first.c.won, second.c.won)
    query = (
        select(*keys, func.count())
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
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


# per kept map where the team led after the first half (more rounds won than lost in rounds
# 1 to HALF_ROUNDS): (team, window, map won)
def half_leads(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    query = (
        select(k.c.team_id, k.c.window, k.c.won)
        .join_from(team_round, k, on)
        .where(tr.round <= HALF_ROUNDS)
        .group_by(k.c.team_id, k.c.window, k.c.game_id, k.c.won)
        .having(2 * func.sum(cast(tr.won, Integer)) > func.count())
    )
    return conn.execute(query)


# the team's own picks played after a lost kept map of the same series:
# (team, window, lost game, pick's game number, map); the service keeps the first per lost map
def picks_after_lost(conn: Connection, k: Table) -> CursorResult:
    played = game_team.alias("played")
    gt, p, v = game_team.c, played.c, vetoes.c
    query = (
        select(k.c.team_id, k.c.window, k.c.game_id, p.game_number, p.map)
        .join_from(game_team, k, and_(gt.game_id == k.c.game_id, gt.team_id == k.c.team_id))
        .join(
            vetoes,
            and_(
                v.series_id == gt.series_id,
                v.team_id == gt.team_id,
                v.action == VetoAction.pick,
            ),
        )
        .join(
            played,
            and_(
                p.series_id == gt.series_id,
                p.team_id == gt.team_id,
                p.map == v.map,
                p.game_number > gt.game_number,
            ),
        )
        .where(k.c.won.is_(False))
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


# Per team, window, map and player: the rounds he played and those in which he made the round's
# first kill (the earliest kill after the buy phase, ties as in `openings`).
def player_openings(conn: Connection, k: Table) -> CursorResult:
    lo, kl = loadouts.c, kills.c
    order = func.row_number().over(
        partition_by=(kl.game_id, kl.round), order_by=(kl.t, kl.killer_id, kl.victim_id)
    )
    ranked_kills = select(kl.game_id, kl.round, kl.killer_id, order.label("at"))
    ranked_kills = ranked_kills.where(kl.t >= 0).subquery()
    f = ranked_kills.c
    on = and_(
        f.game_id == lo.game_id,
        f.round == lo.round,
        f.at == 1,
        f.killer_id == lo.player_id,
    )
    keys = (lo.team_id, k.c.window, k.c.map, lo.player_id)
    query = (
        select(*keys, func.count(), _count(f.game_id.is_not(None)))
        .select_from(loadouts)
        .join(k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .outerjoin(ranked_kills, on)
        .group_by(*keys)
    )
    return conn.execute(query)


def held_rounds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    tr, lo = detail_team_round.c, loadouts.c
    held = exists().where(
        lo.game_id == tr.game_id,
        lo.round == tr.round,
        lo.team_id == tr.team_id,
        lo.sniper == weapon,
    )
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side, tr.buy)
    query = (
        select(*keys, func.count(), _count(held), _count(tr.won), _count(and_(held, tr.won)))
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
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
    lo, tr = loadouts.c, detail_team_round.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.agent)
    query = (
        select(*keys, func.count(), func.count(lo.game_id.distinct()))
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        # only rounds the team round table has, the same rounds `held_rounds` counts
        .join(
            detail_team_round,
            and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id),
        )
        .where(lo.sniper == weapon, lo.agent.is_not(None))
        .group_by(*keys)
    )
    return conn.execute(query)


# The weapon tier a player bought: their primary weapon's, else the sidearm's.
def _tier_of_items() -> ColumnElement[str]:
    listed = func.string_split(loadouts.c["items"], ",")

    def has(tier: WeaponTier) -> ColumnElement[bool]:
        return or_(*(func.list_contains(listed, w) for w in tier_weapons(tier)))

    return case(
        *((has(t), literal(t.value)) for t in (*PRIMARY_TIERS, WeaponTier.sidearm)),
        else_=None,
    )


# Rounds a team had at least one player on each weapon tier at the end of the buy phase, with the
# rounds won: (team, window, map, side, tier, rounds, won).
def tier_rounds(conn: Connection, k: Table) -> CursorResult:
    lo, tr = loadouts.c, detail_team_round.c
    tier = _tier_of_items().label("tier")
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side, tier, lo.game_id, lo.round, tr.won)
    rounds = (
        select(*keys)
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id),
        )
        .where(lo["items"].is_not(None))
        .group_by(*keys)
        .subquery("tier_rounds")
    )
    r = rounds.c
    query = (
        select(r.team_id, r.window, r.map, r.side, r.tier, func.count(), _count(r.won))
        .where(r.tier.is_not(None))
        .group_by(r.team_id, r.window, r.map, r.side, r.tier)
    )
    return conn.execute(query)


# Maps with a holder of the weapon, by the agents in the team's lineup: (team, window, agent,
# maps). The lineup's agents count whether or not they held it.
def lineup_agents(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, tr = loadouts.c, detail_team_round.c
    held = (
        select(lo.game_id, lo.team_id)
        .join_from(
            loadouts, detail_team_round, and_(tr.game_id == lo.game_id, tr.round == lo.round)
        )
        .where(lo.sniper == weapon, tr.team_id == lo.team_id)
        .distinct()
        .subquery("held_maps")
    )
    keys = (k.c.team_id, k.c.window, lo.agent)
    query = (
        select(*keys, func.count(lo.game_id.distinct()))
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .join(held, and_(held.c.game_id == lo.game_id, held.c.team_id == lo.team_id))
        .where(lo.agent.is_not(None))
        .group_by(*keys)
    )
    return conn.execute(query)


# The latest map each agent's player held the weapon on, by the maps' start: (team, window, map,
# game, started at, agent, player, rounds held).
def holder_lasts(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo = loadouts.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.game_id, k.c.started_at, lo.agent, lo.player_id)
    query = (
        select(*keys, func.count())
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(lo.sniper == weapon, lo.agent.is_not(None))
        .group_by(*keys)
    )
    return conn.execute(query)


# Rounds a player (on an agent) held the weapon, by the round's side and buy, and those won.
def holder_rounds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, tr = loadouts.c, detail_team_round.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.player_id, lo.agent, tr.side, tr.buy)
    query = (
        select(*keys, func.count(), _count(tr.won))
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .join(
            detail_team_round,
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
    keys = (k.c.team_id, k.c.window, k.c.map, kl.game_id, kl.round)
    query = (
        select(*keys, func.count(), _count(picks))
        .join_from(kills, k, and_(kl.game_id == k.c.game_id, kl.killer_team == k.c.team_id))
        .where(kl.weapon == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


# the first kill of each kept round (earliest, ties by killer and victim) as a duel of the team on
# either side of it, counted by whether the team won it and whether a teammate cast a flash in the
# DUEL_FLASH_SECONDS before it: (team, window, won, flashed, duels)
def first_duels(conn: Connection, k: Table) -> CursorResult:
    kl = kills.c
    order = func.row_number().over(
        partition_by=(kl.game_id, kl.round), order_by=(kl.t, kl.killer_id, kl.victim_id)
    )
    first = select(kl.game_id, kl.round, kl.t, kl.killer_team, kl.victim_team, order.label("n"))
    first = first.where(kl.t >= 0).subquery("first_kill")
    f, c = first.c, casts.c
    flashed = exists().where(
        c.game_id == f.game_id,
        c.round == f.round,
        c.team_id == k.c.team_id,
        c.ability.in_(names_of("flash")),
        c.slot.not_in(["PASSIVE", "ULTIMATE"]),
        c.t.between(f.t - DUEL_FLASH_SECONDS, f.t),
    )
    won = f.killer_team == k.c.team_id
    keys = (k.c.team_id, k.c.window, won, flashed)
    query = (
        select(*keys, func.count())
        .join_from(
            first,
            k,
            and_(f.game_id == k.c.game_id, k.c.team_id.in_((f.killer_team, f.victim_team))),
        )
        .where(f.n == 1)
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query)


# full-buy rounds of a team by the map's place in the series (`late`: the third map or later):
# (team, window, map, late, rounds, rounds with the weapon held at the end of the buy phase)
def full_buy_holds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    tr, lo, gt = detail_team_round.c, loadouts.c, game_team.c
    held = exists().where(
        lo.game_id == tr.game_id,
        lo.round == tr.round,
        lo.team_id == tr.team_id,
        lo.sniper == weapon,
    )
    late = (gt.game_number >= LATE_MAP).label("late")
    keys = (k.c.team_id, k.c.window, k.c.map, late)
    query = (
        select(*keys, func.count(), _count(held))
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .join(game_team, and_(gt.game_id == tr.game_id, gt.team_id == tr.team_id))
        .where(tr.buy == BuyKind.full)
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query)


# (team, window, side, buy, opponent's buy, won, Operator held, first kill theirs, planted by
# PLANT_EARLY, rounds) of the kept maps' bought rounds: the buy against buy grid and how each buy
# is played
def buy_rounds(conn: Connection, k: Table) -> CursorResult:
    them = detail_team_round.alias("opp")
    tr, opp = detail_team_round.c, them.c
    kl, pl = kills.c, plants.c
    first = (
        select(kl.game_id, kl.round, func.arg_min(kl.killer_team, kl.t).label("team"))
        .where(kl.t >= 0, kl.killer_team != kl.victim_team)
        .group_by(kl.game_id, kl.round)
        .subquery()
    )
    planted = (
        select(pl.game_id, pl.round, pl.team_id, func.min(pl.t).label("t"))
        .group_by(pl.game_id, pl.round, pl.team_id)
        .subquery()
    )
    keys = (
        k.c.team_id,
        k.c.window,
        tr.side,
        tr.buy,
        opp.buy.label("against"),
        tr.won,
        func.coalesce(tr.operators, 0) > 0,
        func.coalesce(first.c.team == tr.team_id, False),
        func.coalesce(planted.c.t < PLANT_EARLY, False),
    )
    query = (
        select(*keys, func.count())
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .join(
            them,
            and_(opp.game_id == tr.game_id, opp.round == tr.round, opp.team_id == tr.opp_id),
        )
        .join(first, and_(first.c.game_id == tr.game_id, first.c.round == tr.round), isouter=True)
        .join(
            planted,
            and_(
                planted.c.game_id == tr.game_id,
                planted.c.round == tr.round,
                planted.c.team_id == tr.team_id,
            ),
            isouter=True,
        )
        .where(tr.buy.is_not(None), opp.buy.is_not(None), tr.buy != BuyKind.pistol)
        .group_by(*keys)
    )
    return conn.execute(query)
