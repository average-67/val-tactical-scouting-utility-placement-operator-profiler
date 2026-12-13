# Loadouts record the sniper (or Odin) each player held at the end of the buy phase; every reader
# takes the weapon, the Operator by default in the routes.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, exists, func, or_, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group, one_game
from val_scout.core.order import ranked
from val_scout.dao.build_schema import kills, loadouts, team_round
from val_scout.schemas.enums import BuyKind, Feature, Unit, Weapon, weapon_feature
from val_scout.schemas.operator import AgentHold, BySide, MapHold, OperatorOut, WeaponHeld
from val_scout.services import rows
from val_scout.services.players import Pools, pools
from val_scout.services.reads import per_run

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import ColumnElement, Connection

type Key = tuple[str, str]  # (team, window)
type Slice = tuple[str, str, str]  # (team, window, map); the map "" is all maps


def _count(cond: ColumnElement[bool]) -> ColumnElement[int]:
    return func.sum(cast(cond, Integer))


@per_run
@cache
def held_rounds(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Key, list[tuple]]:
    k, tr, lo = rows.kept(conn), team_round.c, loadouts.c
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
    out = defaultdict(list)
    for team, window, *rest in conn.execute(query):
        out[team, window].append(tuple(rest))
    return out


@per_run
@cache
def maps_played(conn: Connection) -> dict[Key, Counter[str]]:
    k = rows.kept(conn)
    query = select(k.c.team_id, k.c.window, k.c.map, func.count()).group_by(
        k.c.team_id, k.c.window, k.c.map
    )
    out: dict[Key, Counter[str]] = defaultdict(Counter)
    for team, window, m, n in conn.execute(query):
        out[team, window][m] = n
    return out


@per_run
@cache
def holders(
    conn: Connection, weapon: Weapon = Weapon.operator
) -> dict[Slice, tuple[Counter[str], Counter[int]]]:
    k, lo = rows.kept(conn), loadouts.c
    keys = (k.c.team_id, k.c.window, k.c.map, lo.game_id, lo.player_id)
    query = (
        select(*keys, func.count())
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(lo.sniper == weapon)
        .group_by(*keys)
    )
    rounds: dict[Slice, Counter[str]] = defaultdict(Counter)
    players: dict[tuple[str, str, str, str], int] = Counter()
    for team, window, m, game, player, n in conn.execute(query):
        for at in ("", m):
            rounds[team, window, at][player] += n
            players[team, window, at, game] += 1
    out = {key: (c, Counter()) for key, c in rounds.items()}
    for (team, window, at, _), n in players.items():
        out[team, window, at][1][n > 1] += 1
    return out


# Rounds an Operator was held, by the holder's agent, with the kept maps it happened on.
@per_run
@cache
def holder_agents(
    conn: Connection, weapon: Weapon = Weapon.operator
) -> dict[Slice, dict[str, tuple[int, int]]]:
    k, lo, tr = rows.kept(conn), loadouts.c, team_round.c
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
    rounds: dict[Slice, dict[str, list[int]]] = defaultdict(dict)
    for team, window, m, agent, n, maps in conn.execute(query):
        for at in ("", m):
            found = rounds[team, window, at].setdefault(agent, [0, 0])
            found[0] += n
            found[1] += maps  # a game has one map, so the maps add up over the map slices
    return {
        key: {a: (n, maps) for a, (n, maps) in agents.items()} for key, agents in rounds.items()
    }


# A duel is the round's first kill with a holder as killer or victim.
@per_run
@cache
def openings(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, Counter[str]]:
    k, lo, kl = rows.kept(conn), loadouts.c, kills.c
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
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, n, won in conn.execute(query):
        for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
            out[key]["n"] += n
            out[key]["x"] += int(won or 0)
    return out


# A pickup round: a player with no Operator at the end of the buy phase killed with one. The kill
# is the first sign of the pickup, so its time and spot are not the pickup's; `precise` means every
# such kill carries the killer's position and a round clock.
@per_run
@cache
def pickup_rounds(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, Counter[str]]:
    k, lo, kl = rows.kept(conn), loadouts.c, kills.c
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
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, _, _, _, picked, placed in conn.execute(query):
        for at in ("", m):
            c = out[team, window, at]
            c["n"] += 1
            c["x"] += bool(picked)
            c["precise"] += bool(picked) and picked == placed
    return out


def _duels(c: Counter[str]) -> Rate:
    return Rate(x=c["x"], n=c["n"], unit=Unit.duels)


def _rate(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.rounds)


def build(
    conn: Connection,
    team: str,
    window: str,
    map_name: str | None = None,
    weapon: Weapon = Weapon.operator,
) -> OperatorOut | None:
    at = map_name or ""
    found = [r for r in held_rounds(conn, weapon).get((team, window), []) if not at or r[0] == at]
    if not found:
        return None
    side: dict[str, Counter[str]] = defaultdict(Counter)
    buy: dict[str, Counter[str]] = defaultdict(Counter)
    per_map: dict[str, Counter[str]] = defaultdict(Counter)
    total: Counter[str] = Counter()
    for m, sd, by, n, held, won, held_won in found:
        c = Counter(n=n, held=int(held or 0), won=int(won or 0), held_won=int(held_won or 0))
        for into in (side[sd], buy[by], per_map[m], total):
            into.update(c)
    held_by, changed = holders(conn, weapon).get((team, window, at), (Counter(), Counter()))
    # a handle is named only for a player on the players answer: the same `MIN_GAMES` maps floor
    named = pools(conn).get((team, window, at), Pools()).maps
    names = rows.handles(conn)
    top = ranked({(p not in names, names.get(p, ""), p or ""): n for p, n in held_by.items()}, 1)
    leader = top[0][0][2] if top else None
    hands = changed[True] + changed[False]
    played = maps_played(conn)[team, window]
    league_at = rows.league_window(conn, team, window)
    mine = openings(conn, weapon).get((team, window, at), Counter())
    own_league = openings(conn, weapon).get((team, league_at, at), Counter())
    by_map = [
        MapHold(map=m, hold=_rate(c["held"], c["n"]))
        for m, c in per_map.items()
        if keep_group(played[m])
    ]
    held_total = total["held"]
    picked = pickup_rounds(conn, weapon).get((team, window, at), Counter())
    agents = [
        AgentHold(agent=a, held=_rate(n, held_total))
        for a, (n, maps) in holder_agents(conn, weapon).get((team, window, at), {}).items()
        if keep_group(maps)
    ]
    return OperatorOut(
        hold=BySide(**{sd: _rate(side[sd]["held"], side[sd]["n"]) for sd in BySide.model_fields}),
        by_buy={b: _rate(buy[b]["held"], buy[b]["n"]) for b in BuyKind},
        main_holder=names.get(leader) if leader in named else None,
        changes_hands=(
            Rate(x=0, n=0, unit=Unit.maps, hidden=True)
            if one_game(hands)
            else Rate(x=changed[True], n=hands, unit=Unit.maps)
        ),
        pickups=_rate(picked["x"], picked["n"]),
        pickups_precise=_rate(picked["precise"], picked["x"]),
        won_with=_rate(total["held_won"], total["held"]),
        won_without=_rate(total["won"] - total["held_won"], total["n"] - total["held"]),
        opening_duels=_duels(mine),
        league_opening_duels=_duels(
            openings(conn, weapon).get(("", league_at, at), Counter()) - own_league
        ),
        by_map=sorted(by_map, key=lambda h: (-h.hold.n, h.map)),
        by_agent=sorted(agents, key=lambda a: (-a.held.x, a.agent)),
    )


# both sides of a hold: a hidden side hides the total, never a count over the other side alone
def held_both(hold: BySide) -> Rate:
    a, d = hold.attacker, hold.defender
    if a.hidden or d.hidden:
        return Rate(x=0, n=0, unit=Unit.rounds, hidden=True)
    return Rate(x=a.x + d.x, n=a.n + d.n, unit=Unit.rounds)


# every weapon's held rounds from its stored answer under the same key, composed at request time
def weapons_held(read: Callable[[Feature], object]) -> list[WeaponHeld]:
    out = []
    for w in Weapon:
        if body := read(weapon_feature(Feature.operator, w)):
            held = held_both(OperatorOut.model_validate(body).hold)
            out.append(WeaponHeld(weapon=w, held=held))
    return out
