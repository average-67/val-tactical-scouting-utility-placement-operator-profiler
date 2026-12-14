# Loadouts record the sniper (or Odin) each player held at the end of the buy phase; every reader
# takes the weapon, the Operator by default in the routes.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING, Any

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group, one_game
from val_scout.core.order import ranked
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Feature, Unit, Weapon, weapon_feature
from val_scout.schemas.operator import (
    AgentHold,
    BySide,
    MapHold,
    OperatorOut,
    PlayerHold,
    WeaponHeld,
)
from val_scout.services import rows
from val_scout.services.players import Pools, pools

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection

type Key = tuple[str, str]  # (team, window)
type Slice = tuple[str, str, str]  # (team, window, map); the map "" is all maps


@per_run
@cache
def held_rounds(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Key, list[tuple]]:
    out = defaultdict(list)
    for team, window, *rest in round_reads.held_rounds(conn, rows.kept(conn), weapon):
        out[team, window].append(tuple(rest))
    return out


@per_run
@cache
def maps_played(conn: Connection) -> dict[Key, Counter[str]]:
    out: dict[Key, Counter[str]] = defaultdict(Counter)
    for team, window, m, n in round_reads.map_counts(conn, rows.kept(conn)):
        out[team, window][m] = n
    return out


@per_run
@cache
def holders(
    conn: Connection, weapon: Weapon = Weapon.operator
) -> dict[Slice, tuple[Counter[str], Counter[int]]]:
    rounds: dict[Slice, Counter[str]] = defaultdict(Counter)
    players: dict[tuple[str, str, str, str], int] = Counter()
    for team, window, m, game, player, n in round_reads.holders(conn, rows.kept(conn), weapon):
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
    found = round_reads.holder_agents(conn, rows.kept(conn), weapon)
    rounds: dict[Slice, dict[str, list[int]]] = defaultdict(dict)
    for team, window, m, agent, n, maps in found:
        for at in ("", m):
            found = rounds[team, window, at].setdefault(agent, [0, 0])
            found[0] += n
            found[1] += maps  # a game has one map, so the maps add up over the map slices
    return {
        key: {a: (n, maps) for a, (n, maps) in agents.items()} for key, agents in rounds.items()
    }


# a listed agent or player held the weapon in this many rounds at least: under it 4 in 10 rows
# (measured on the 2026 data) are a handful of rounds
HOLDER_LEAST = 8

# the weapons whose holders are listed: Marshal and Odin are held in too few rounds per holder
BLOCK_WEAPONS = frozenset({Weapon.operator, Weapon.outlaw, Weapon.judge})

type Who = tuple[str, str]  # ("player", id) or ("agent", name)


# One holder's rounds: held, won, per side and buy, and his first duels, by slice.
@per_run
@cache
def blocks(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, dict[Who, Counter]]:
    out: dict[Slice, dict[Who, Counter]] = defaultdict(lambda: defaultdict(Counter))
    for team, window, m, player, agent, side, buy, n, won in round_reads.holder_rounds(
        conn, rows.kept(conn), weapon
    ):
        for at in ("", m):
            for who in (("player", player), ("agent", agent)):
                if who[1] is not None:
                    c = out[team, window, at][who]
                    c["held"] += n
                    c["won"] += int(won or 0)
                    c[side] += n
                    c[buy] += n
    for team, window, m, player, agent, n, x in round_reads.holder_openings(
        conn, rows.kept(conn), weapon
    ):
        for at in ("", m):
            for who in (("player", player), ("agent", agent)):
                if who[1] is not None:
                    c = out[team, window, at][who]
                    c["duels"] += n
                    c["duels_won"] += int(x or 0)
    return out


# Maps each player held the weapon on, by slice.
@per_run
@cache
def holder_maps(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, Counter[str]]:
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, _, player, _ in round_reads.holders(conn, rows.kept(conn), weapon):
        for at in ("", m):
            out[team, window, at][player] += 1
    return out


# A duel is the round's first kill with a holder as killer or victim.
@per_run
@cache
def openings(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, Counter[str]]:
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, n, won in round_reads.openings(conn, rows.kept(conn), weapon):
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
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, _, _, _, picked, placed in round_reads.pickup_rounds(
        conn, rows.kept(conn), weapon
    ):
        for at in ("", m):
            c = out[team, window, at]
            c["n"] += 1
            c["x"] += bool(picked)
            c["precise"] += bool(picked) and picked == placed
    return out


def _held(found: dict[Who, Counter], who: Who) -> bool:
    return found.get(who, Counter())["held"] >= HOLDER_LEAST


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
    # an unnamed leader is never replaced by a runner-up, whatever the rule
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
    mine_blocks = (
        blocks(conn, weapon).get((team, window, at), {}) if weapon in BLOCK_WEAPONS else {}
    )

    team_maps = played[at] if at else sum(played.values())

    def block(who: Who, maps: int) -> dict[str, Any]:
        c = mine_blocks.get(who, Counter())
        return {
            "held": _rate(c["held"], held_total),
            "maps": Rate(x=maps, n=team_maps, unit=Unit.maps),
            "hold": BySide(**{sd: _rate(c[sd], side[sd]["n"]) for sd in BySide.model_fields}),
            "by_buy": {b: _rate(c[b], buy[b]["n"]) for b in BuyKind},
            "won_with": _rate(c["won"], c["held"]),
            "won_without": _rate(total["won"] - c["won"], total["n"] - c["held"]),
            "opening_duels": _duels(Counter(x=c["duels_won"], n=c["duels"])),
        }

    agents = [
        AgentHold(agent=a, **block(("agent", a), maps))
        for a, (_, maps) in holder_agents(conn, weapon).get((team, window, at), {}).items()
        if weapon in BLOCK_WEAPONS and keep_group(maps) and _held(mine_blocks, ("agent", a))
    ]
    on_maps = holder_maps(conn, weapon).get((team, window, at), Counter())
    listed = [
        PlayerHold(player=names[p], **block(("player", p), maps))
        for p, maps in on_maps.items()
        if weapon in BLOCK_WEAPONS
        and p in named
        and p in names
        and keep_group(maps)
        and _held(mine_blocks, ("player", p))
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
        by_player=sorted(listed, key=lambda p: (-p.held.x, p.player)),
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
