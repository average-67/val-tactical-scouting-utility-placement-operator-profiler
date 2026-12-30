from typing import TYPE_CHECKING

from sqlalchemy import (
    Integer,
    and_,
    case,
    cast,
    distinct,
    exists,
    func,
    literal,
    or_,
    select,
    union,
)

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
from val_scout.core.windows import ALL, OPPONENT
from val_scout.dao.build_reads.joins import first_kills, holding, in_game, in_round
from val_scout.dao.build_reads.sources import (
    casts,
    comps,
    detail_games,
    detail_team_round,
    game_team,
    kills,
    loadouts,
    plants,
    rosters,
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
        Subquery,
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
        self.base = detail_team_round.join(k, in_game(tr, k))

    def grouped(self, joined: FromClause, *values: ColumnElement, where: tuple = ()) -> Select:
        return select(*self.keys, *values).select_from(joined).where(*where).group_by(*self.keys)


def _pace(r: _Rounds) -> Select:
    tr = detail_team_round.c
    first = first_kills()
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


# each pair is (count, rounds): the buys over the rounds with a known buy, the wins over all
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
    buys = [x for b in ("eco", "half", "full") for x in (_count(tr.buy == b), func.count(tr.buy))]
    return r.grouped(r.base.join(earlier, on), *buys, _count(tr.won), func.count())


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


# (team, window, map, side, game, then x and n per habit); read one query to its end before
# taking the next
def habit_rows(
    conn: Connection, k: Table, *, all_window: bool = False
) -> Iterator[tuple[tuple[str, ...], CursorResult]]:
    for query, names in _queries(_Rounds(k)):
        yield names, conn.execute(query.where(k.c.window == ALL) if all_window else query)


def comp_counts(conn: Connection, k: Table) -> CursorResult:
    query = (
        select(k.c.team_id, k.c.window, k.c.map, comps.c.comp, func.count())
        .join_from(comps, k, in_game(comps.c, k))
        .group_by(k.c.team_id, k.c.window, k.c.map, comps.c.comp)
    )
    return conn.execute(query)


def map_counts(conn: Connection, k: Table) -> CursorResult:
    query = (
        select(k.c.team_id, k.c.window, k.c.map, func.count())
        .where(k.c.game_id.in_(select(detail_games.c.game_id)))
        .group_by(k.c.team_id, k.c.window, k.c.map)
    )
    return conn.execute(query)


def map_records(conn: Connection, k: Table, team: str | None = None) -> CursorResult:
    keys = (k.c.team_id, k.c.window, k.c.map)
    query = select(*keys, func.sum(cast(k.c.won, Integer)), func.count()).group_by(*keys)
    return conn.execute(query if team is None else query.where(k.c.team_id == team))


def round_records(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    on = in_game(tr, k)
    keys = (k.c.team_id, k.c.window, k.c.map)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(team_round, k, on)
        .group_by(*keys)
    )
    return conn.execute(query)


def side_records(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    on = in_game(tr, k)
    keys = (k.c.team_id, k.c.window, tr.side)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(team_round, k, on)
        .group_by(*keys)
    )
    return conn.execute(query)


def buy_records(conn: Connection, k: Table) -> CursorResult:
    tr = detail_team_round.c
    on = in_game(tr, k)
    keys = (k.c.team_id, k.c.window, tr.buy)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(detail_team_round, k, on)
        .group_by(*keys)
    )
    return conn.execute(query)


def side_buys(conn: Connection, k: Table) -> CursorResult:
    tr = detail_team_round.c
    on = in_game(tr, k)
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
        .join_from(detail_team_round, k, in_game(tr, k))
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


# (team, window, map won) where the team led after HALF_ROUNDS
def half_leads(conn: Connection, k: Table) -> CursorResult:
    tr = team_round.c
    on = in_game(tr, k)
    query = (
        select(k.c.team_id, k.c.window, k.c.won)
        .join_from(team_round, k, on)
        .where(tr.round <= HALF_ROUNDS)
        .group_by(k.c.team_id, k.c.window, k.c.game_id, k.c.won)
        .having(2 * func.sum(cast(tr.won, Integer)) > func.count())
    )
    return conn.execute(query)


# (team, window, lost game, pick's game number, map); the service keeps the first per lost map
def picks_after_lost(conn: Connection, k: Table) -> CursorResult:
    played = game_team.alias("played")
    gt, p, v = game_team.c, played.c, vetoes.c
    query = (
        select(k.c.team_id, k.c.window, k.c.game_id, p.game_number, p.map)
        .join_from(game_team, k, in_game(gt, k))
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


# from the loadouts, and from the line-up for a game with results only
def _played() -> Subquery:
    lo, ro = loadouts.c, rosters.c
    listed = select(
        ro.team_id, ro.player_id, func.nullif(ro.character_name, "UNKNOWN"), ro.game_id
    ).where(ro.game_id.not_in(select(detail_games.c.game_id)))
    return union(select(lo.team_id, lo.player_id, lo.agent, lo.game_id), listed).subquery()


# (team, window, player): the players whose last map in the window is the newest, most maps first
def latest_players(conn: Connection, k: Table, size: int) -> CursorResult:
    played = _played()
    p = played.c
    order = func.row_number().over(
        partition_by=(k.c.team_id, k.c.window),
        order_by=(
            func.max(k.c.started_at).desc().nulls_last(),
            func.count(distinct(p.game_id)).desc(),
            p.player_id,
        ),
    )
    found = (
        select(k.c.team_id, k.c.window, p.player_id, order.label("place"))
        .join_from(played, k, in_game(p, k))
        .where(k.c.kind != OPPONENT)
        .group_by(k.c.team_id, k.c.window, p.player_id)
        .subquery()
    )
    f = found.c
    query = select(f.team_id, f.window, f.player_id).where(f.place <= size)
    return conn.execute(query.order_by(f.team_id, f.window, f.place))


def player_maps(conn: Connection, k: Table, team: str) -> CursorResult:
    played = _played()
    p, gt = played.c, game_team.c
    query = (
        select(k.c.window, p.player_id, p.agent, p.game_id, k.c.map, gt.started_at)
        .distinct()
        .join_from(played, k, in_game(p, k))
        .join(game_team, and_(gt.game_id == p.game_id, gt.team_id == p.team_id))
        .where(p.team_id == team)
    )
    return conn.execute(query)


# with a weapon, only rounds he held it at the end of the buy phase
def player_survival(conn: Connection, k: Table, weapon: Weapon | None = None) -> CursorResult:
    lo, kl = loadouts.c, kills.c
    died = exists().where(
        kl.game_id == lo.game_id, kl.round == lo.round, kl.victim_id == lo.player_id
    )
    keys = (lo.team_id, k.c.window, lo.player_id, lo.agent)
    query = (
        select(*keys, func.count(), _count(died))
        .join_from(loadouts, k, in_game(lo, k))
        .join(detail_team_round, in_round(lo))
        .where(lo.agent.is_not(None), *([lo.sniper == weapon] if weapon else []))
        .group_by(*keys)
    )
    return conn.execute(query)


def player_openings(conn: Connection, k: Table, team: str) -> CursorResult:
    lo = loadouts.c
    first = first_kills()
    f = first.c
    on = and_(
        f.game_id == lo.game_id,
        f.round == lo.round,
        f.killer_id == lo.player_id,
    )
    keys = (k.c.window, k.c.map, lo.player_id)
    query = (
        select(*keys, func.count(), _count(f.game_id.is_not(None)))
        .select_from(loadouts)
        .join(k, in_game(lo, k))
        .outerjoin(first, on)
        .where(lo.team_id == team, exists().where(in_round(lo)))
        .group_by(*keys)
    )
    return conn.execute(query)


def held_rounds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    tr = detail_team_round.c
    held = holding(weapon)
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side, tr.buy)
    query = (
        select(*keys, func.count(), _count(held), _count(tr.won), _count(and_(held, tr.won)))
        .join_from(detail_team_round, k, in_game(tr, k))
        .group_by(*keys)
    )
    return conn.execute(query)


def holders(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo = loadouts.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.game_id, lo.player_id)
    query = (
        select(*keys, func.count())
        .join_from(loadouts, k, in_game(lo, k))
        .join(
            detail_team_round,
            in_round(lo),
        )
        .where(lo.sniper == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


def holder_agents(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo = loadouts.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.agent)
    query = (
        select(*keys, func.count(), func.count(lo.game_id.distinct()))
        .join_from(loadouts, k, in_game(lo, k))
        # only rounds the team round table has, the same rounds `held_rounds` counts
        .join(
            detail_team_round,
            in_round(lo),
        )
        .where(lo.sniper == weapon, lo.agent.is_not(None))
        .group_by(*keys)
    )
    return conn.execute(query)


def _tier_of_items() -> ColumnElement[str]:
    listed = func.string_split(loadouts.c["items"], ",")

    def has(tier: WeaponTier) -> ColumnElement[bool]:
        return or_(*(func.list_contains(listed, w) for w in tier_weapons(tier)))

    return case(
        *((has(t), literal(t.value)) for t in (*PRIMARY_TIERS, WeaponTier.sidearm)),
        else_=None,
    )


# each row: team, window, map, side, tier, rounds, won
def tier_rounds(conn: Connection, k: Table) -> CursorResult:
    lo, tr = loadouts.c, detail_team_round.c
    tier = _tier_of_items().label("tier")
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side, tier, lo.game_id, lo.round, tr.won)
    rounds = (
        select(*keys)
        .join_from(loadouts, k, in_game(lo, k))
        .join(
            detail_team_round,
            in_round(lo),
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


# (team, window, agent, maps): lineup agents count whether or not they held the weapon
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
        .join_from(loadouts, k, in_game(lo, k))
        .join(held, and_(held.c.game_id == lo.game_id, held.c.team_id == lo.team_id))
        .where(lo.agent.is_not(None))
        .group_by(*keys)
    )
    return conn.execute(query)


# (team, window, map, game, started at, agent, player, rounds held)
def holder_lasts(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo = loadouts.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.game_id, k.c.started_at, lo.agent, lo.player_id)
    query = (
        select(*keys, func.count())
        .join_from(loadouts, k, in_game(lo, k))
        .join(
            detail_team_round,
            in_round(lo),
        )
        .where(lo.sniper == weapon, lo.agent.is_not(None))
        .group_by(*keys)
    )
    return conn.execute(query)


def holder_rounds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo, tr = loadouts.c, detail_team_round.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.player_id, lo.agent, tr.side, tr.buy)
    query = (
        select(*keys, func.count(), _count(tr.won))
        .join_from(loadouts, k, in_game(lo, k))
        .join(
            detail_team_round,
            in_round(lo),
        )
        .where(lo.sniper == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


def openings(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo = loadouts.c
    first = first_kills()
    f = first.c
    on = and_(
        f.game_id == lo.game_id,
        f.round == lo.round,
        or_(f.killer_id == lo.player_id, f.victim_id == lo.player_id),
    )
    query = (
        select(k.c.team_id, k.c.window, k.c.map, func.count(), _count(f.killer_id == lo.player_id))
        .join_from(loadouts, first, on)
        .join(k, in_game(lo, k))
        .where(lo.sniper == weapon)
        .group_by(k.c.team_id, k.c.window, k.c.map)
    )
    return conn.execute(query)


def holder_openings(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    lo = loadouts.c
    first = first_kills()
    f = first.c
    on = and_(
        f.game_id == lo.game_id,
        f.round == lo.round,
        or_(f.killer_id == lo.player_id, f.victim_id == lo.player_id),
    )
    keys = (k.c.team_id, k.c.window, k.c.map, lo.player_id, lo.agent)
    query = (
        select(*keys, func.count(), _count(f.killer_id == lo.player_id))
        .join_from(loadouts, first, on)
        .join(k, in_game(lo, k))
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
        .join_from(kills, k, in_game(kl, k, kl.killer_team))
        .where(kl.weapon == weapon)
        .group_by(*keys)
    )
    return conn.execute(query)


# (team, window, won, flashed, duels); flashed: a teammate of the duelist cast a flash in the
# DUEL_FLASH_SECONDS before the kill
def first_duels(conn: Connection, k: Table) -> CursorResult:
    first = first_kills()
    f, c = first.c, casts.c
    won = f.killer_team == k.c.team_id
    flashed = exists().where(
        c.game_id == f.game_id,
        c.round == f.round,
        c.team_id == k.c.team_id,
        c.player_id.is_distinct_from(case((won, f.killer_id), else_=f.victim_id)),
        c.ability.in_(names_of("flash")),
        c.slot.not_in(["PASSIVE", "ULTIMATE"]),
        c.t.between(f.t - DUEL_FLASH_SECONDS, f.t),
    )
    keys = (k.c.team_id, k.c.window, won, flashed)
    query = (
        select(*keys, func.count())
        .join_from(
            first,
            k,
            and_(f.game_id == k.c.game_id, k.c.team_id.in_((f.killer_team, f.victim_team))),
        )
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query)


# (team, window, map, late, rounds, rounds held); late: third map of the series or later
def full_buy_holds(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    tr, gt = detail_team_round.c, game_team.c
    held = holding(weapon)
    late = (gt.game_number >= LATE_MAP).label("late")
    keys = (k.c.team_id, k.c.window, k.c.map, late)
    query = (
        select(*keys, func.count(), _count(held))
        .join_from(detail_team_round, k, in_game(tr, k))
        .join(game_team, and_(gt.game_id == tr.game_id, gt.team_id == tr.team_id))
        .where(tr.buy == BuyKind.full)
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query)


# (team, window, side, buy, opponent's buy, won, Operator held, first kill theirs, planted by
# PLANT_EARLY, rounds)
def buy_rounds(conn: Connection, k: Table) -> CursorResult:
    them = detail_team_round.alias("opp")
    tr, opp = detail_team_round.c, them.c
    pl = plants.c
    first = first_kills()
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
        func.coalesce(first.c.killer_team == tr.team_id, False),
        func.coalesce(planted.c.t < PLANT_EARLY, False),
    )
    query = (
        select(*keys, func.count())
        .join_from(detail_team_round, k, in_game(tr, k))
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
