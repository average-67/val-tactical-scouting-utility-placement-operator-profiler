# Loadouts record the sniper (or Odin) each player held at the end of the buy phase; every reader
# takes the weapon, the Operator by default in the routes.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING, Any

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.core.weapons import WeaponTier
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Feature, Weapon, weapon_feature
from val_scout.schemas.operator import (
    AgentHold,
    AgentOperatorRank,
    BySide,
    LastHolder,
    MapHold,
    MapNumberHold,
    OperatorOut,
    PlayerHold,
    TierHold,
    WeaponHeld,
)
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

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


# full-buy rounds and those with the weapon held, by slice and early (maps 1-2) or late
@per_run
@cache
def map_number_holds(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, Counter]:
    out: dict[Slice, Counter] = defaultdict(Counter)
    for team, window, m, late, n, held in round_reads.full_buy_holds(conn, rows.kept(conn), weapon):
        for at in ("", m):
            out[team, window, at].update({f"n_{late}": n, f"held_{late}": int(held or 0)})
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


# Per slice and agent, the holders of each map: (map start, game) -> player -> rounds.
@per_run
@cache
def agent_maps(
    conn: Connection, weapon: Weapon = Weapon.operator
) -> dict[Slice, dict[str, dict[tuple[Any, str], Counter[str]]]]:
    out: dict[Slice, dict[str, dict[tuple[Any, str], Counter[str]]]] = defaultdict(
        lambda: defaultdict(lambda: defaultdict(Counter))
    )
    for team, window, m, game, at, agent, player, n in round_reads.holder_lasts(
        conn, rows.kept(conn), weapon
    ):
        for slice_ in ("", m):
            out[team, window, slice_][agent][at, game][player] += n
    return out


# the latest map of the group: by start, then game ID (a map without a start is the oldest)
def _latest(maps: Iterable[tuple[Any, str]]) -> tuple[Any, str]:
    return max(maps, key=lambda k: (k[0] is not None, k[0] or 0, k[1]))


# The league's holder rounds and lineup maps per agent, by window (every team, every map).
@per_run
@cache
def league_agents(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[str, Counter[str]]:
    out: dict[str, Counter[str]] = defaultdict(Counter)
    for _, window, _, agent, rounds, _ in round_reads.holder_agents(conn, rows.kept(conn), weapon):
        out[window][f"rounds:{agent}"] += rounds
    for _, window, agent, maps in round_reads.lineup_agents(conn, rows.kept(conn), weapon):
        out[window][f"maps:{agent}"] += maps
    return out


# the rule as tested: agents by the league's holder rounds per map of the agent (an agent with no
# map counts 0), ties by agent
def _rank_agents(c: Counter[str]) -> list[AgentOperatorRank]:
    agents = {k.split(":", 1)[1] for k in c}
    found = [
        AgentOperatorRank(agent=a, rounds=c[f"rounds:{a}"], maps=c[f"maps:{a}"]) for a in agents
    ]
    return sorted(found, key=lambda r: (-(r.rounds / r.maps if r.maps else 0), r.agent))


# Rounds with at least one player on a weapon tier, by slice: n_ rounds are in `league_sums`.
@per_run
@cache
def tier_sums(conn: Connection) -> dict[Slice, Counter[str]]:
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, sd, tier, n, won in round_reads.tier_rounds(conn, rows.kept(conn)):
        c = Counter({tier: n, f"{tier}_won": int(won or 0), f"{tier}_{sd}": n})
        for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
            out[key].update(c)
    return out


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


# Every team's held rounds summed by slice, the league's (team "") included: rounds, held, won,
# held and won, and per side the rounds, the held ones and those held in a half or full buy.
@per_run
@cache
def league_sums(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, Counter[str]]:
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for (team, window), found in held_rounds(conn, weapon).items():
        for m, sd, by, n, raw_held, won, held_won in found:
            held = int(raw_held or 0)
            c = Counter(n=n, held=held, won=int(won or 0), held_won=int(held_won or 0))
            c.update({f"n_{sd}": n, f"held_{sd}": held})
            if by in (BuyKind.half, BuyKind.full):
                c[f"gun_{sd}"] += held
            for key in ((team, window, m), (team, window, ""), ("", window, m), ("", window, "")):
                out[key].update(c)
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


# A pickup round: a player with no Operator at the end of the buy phase killed with one.
@per_run
@cache
def pickup_rounds(conn: Connection, weapon: Weapon = Weapon.operator) -> dict[Slice, Counter[str]]:
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, _, _, _, picked in round_reads.pickup_rounds(
        conn, rows.kept(conn), weapon
    ):
        for at in ("", m):
            c = out[team, window, at]
            c["n"] += 1
            c["x"] += bool(picked)
    return out


def _duels(c: Counter[str]) -> Share:
    return Share(count=c["x"], total=c["n"])


def _rate(x: int, n: int) -> Share:
    return Share(count=x, total=n)


# per side: the counted rounds (held, or held in a half or full buy) over the side's rounds
def _by_side(c: Counter[str], what: str) -> BySide:
    return BySide(**{sd: _rate(c[f"{what}_{sd}"], c[f"n_{sd}"]) for sd in BySide.model_fields})


# per agent, the player with most rounds (ties by ID) on the agent's latest map with a holder
def _last_holders(
    held: dict[str, dict[tuple[Any, str], Counter[str]]],
    played: dict[str, tuple[int, int]],
    team_maps: int,
    names: dict[str, str],
) -> list[LastHolder]:
    if not held:
        return []
    newest = _latest({k for maps in held.values() for k in maps})
    out = []
    for agent, maps in held.items():
        latest = _latest(maps)
        who = max(sorted(maps[latest]), key=lambda p: maps[latest][p])
        out.append(
            LastHolder(
                agent=agent,
                player=names.get(who),
                maps=Share(count=played[agent][1], total=team_maps),
                last_map_holder=latest == newest,
            )
        )
    return sorted(out, key=lambda h: (-h.maps.count, h.agent))


# the tiers the team bought, most rounds first (ties by tier), each with the league's rounds
def _tiers(
    mine: Counter[str], own: Counter[str], league: Counter[str], others: Counter[str]
) -> list[TierHold]:
    out = [
        TierHold(
            tier=t,
            held=_rate(mine[t], own["n"]),
            won=_rate(mine[f"{t}_won"], mine[t]),
            by_side=BySide(
                **{sd: _rate(mine[f"{t}_{sd}"], own[f"n_{sd}"]) for sd in BySide.model_fields}
            ),
            league_held=_rate(league[t], others["n"]),
        )
        for t in WeaponTier
        if mine[t]
    ]
    return sorted(out, key=lambda h: (-h.held.count, h.tier))


def _shifts(conn: Connection, weapon: Weapon, team: str, window: str, at: str) -> Share:
    changed = holders(conn, weapon).get((team, window, at), (Counter(), Counter()))[1]
    return Share(count=changed[True], total=changed[True] + changed[False])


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

    names = rows.handles(conn)
    top = ranked({(p not in names, names.get(p, ""), p or ""): n for p, n in held_by.items()}, 1)
    leader = top[0][0][2] if top else None
    played = maps_played(conn)[team, window]
    hands = changed[True] + changed[False]
    league_at = rows.league_window(conn, team, window)
    mine = openings(conn, weapon).get((team, window, at), Counter())
    own_league = openings(conn, weapon).get((team, league_at, at), Counter())
    sums = league_sums(conn, weapon)
    own_sums = sums.get((team, window, at), Counter())
    others = sums.get(("", league_at, at), Counter()) - sums.get((team, league_at, at), Counter())
    by_map = [
        MapHold(
            map=m,
            hold=_rate(c["held"], c["n"]),
            changes_hands=_shifts(conn, weapon, team, window, m),
        )
        for m, c in per_map.items()
    ]
    held_total = total["held"]
    by_number = map_number_holds(conn, weapon).get((team, window, at), Counter())
    picked = pickup_rounds(conn, weapon).get((team, window, at), Counter())
    mine_blocks = (
        blocks(conn, weapon).get((team, window, at), {}) if weapon in BLOCK_WEAPONS else {}
    )

    team_maps = played[at] if at else sum(played.values())

    def block(who: Who, maps: int) -> dict[str, Any]:
        own = mine_blocks.get(who, Counter())
        return {
            "held": _rate(own["held"], held_total),
            "maps": Share(count=maps, total=team_maps),
            "hold": BySide(**{p: _rate(own[p], side[p]["n"]) for p in BySide.model_fields}),
            "won_with": _rate(own["won"], own["held"]),
            "won_without": _rate(total["won"] - own["won"], total["n"] - own["held"]),
            "opening_duels": _duels(Counter(x=own["duels_won"], n=own["duels"])),
        }

    agents = [
        AgentHold(agent=a, **block(("agent", a), maps))
        for a, (_, maps) in holder_agents(conn, weapon).get((team, window, at), {}).items()
        if weapon in BLOCK_WEAPONS
    ]
    last = (
        _last_holders(
            agent_maps(conn, weapon).get((team, window, at), {}),
            holder_agents(conn, weapon).get((team, window, at), {}),
            team_maps,
            names,
        )
        if weapon in BLOCK_WEAPONS
        else []
    )
    on_maps = holder_maps(conn, weapon).get((team, window, at), Counter())
    listed = [
        PlayerHold(player=names[p], **block(("player", p), maps))
        for p, maps in on_maps.items()
        if weapon in BLOCK_WEAPONS and p in names
    ]
    all_tiers = tier_sums(conn)
    tiers = (
        _tiers(
            all_tiers.get((team, window, at), Counter()),
            own_sums,
            all_tiers.get(("", league_at, at), Counter())
            - all_tiers.get((team, league_at, at), Counter()),
            others,
        )
        if weapon == Weapon.operator
        else []
    )
    return OperatorOut(
        tiers=tiers,
        last_holder=last,
        holder_agents=_rank_agents(league_agents(conn, weapon).get(league_at, Counter()))
        if weapon == Weapon.operator
        else [],
        hold=BySide(**{sd: _rate(side[sd]["held"], side[sd]["n"]) for sd in BySide.model_fields}),
        by_buy={b: _rate(buy[b]["held"], buy[b]["n"]) for b in BuyKind},
        main_holder=names.get(leader),
        changes_hands=Share(count=changed[True], total=hands),
        pickups=_rate(picked["x"], picked["n"]),
        won_with=_rate(total["held_won"], total["held"]),
        won_without=_rate(total["won"] - total["held_won"], total["n"] - total["held"]),
        opening_duels=_duels(mine),
        league_opening_duels=_duels(
            openings(conn, weapon).get(("", league_at, at), Counter()) - own_league
        ),
        gun_buys=_by_side(own_sums, "gun"),
        league_hold=_by_side(others, "held"),
        league_gun_buys=_by_side(others, "gun"),
        league_won_with=_rate(others["held_won"], others["held"]),
        league_won_without=_rate(others["won"] - others["held_won"], others["n"] - others["held"]),
        by_map_number=MapNumberHold(
            early=_rate(by_number["held_False"], by_number["n_False"]),
            late=_rate(by_number["held_True"], by_number["n_True"]),
        ),
        by_map=sorted(by_map, key=lambda h: (-h.hold.total, h.map)),
        by_agent=sorted(agents, key=lambda a: (-a.held.count, a.agent)),
        by_player=sorted(listed, key=lambda p: (-p.held.count, p.player)),
    )


# both sides of a hold
def held_both(hold: BySide) -> Share:
    a, d = hold.attacker, hold.defender
    return Share(count=a.count + d.count, total=a.total + d.total)


# every weapon's held rounds from its stored answer under the same key, composed at request time
def weapons_held(read: Callable[[Feature], object]) -> list[WeaponHeld]:
    out = []
    for w in Weapon:
        if body := read(weapon_feature(Feature.operator, w)):
            op = OperatorOut.model_validate(body)
            out.append(
                WeaponHeld(weapon=w, held=held_both(op.hold), league=held_both(op.league_hold))
            )
    return out
