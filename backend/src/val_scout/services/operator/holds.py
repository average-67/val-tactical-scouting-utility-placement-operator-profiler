# Loadouts record what each player held at the end of the buy phase.

from collections import Counter, defaultdict
from functools import cache
from itertools import product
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


# the slices a `counted` row adds to, for `rows.league`
def _slices(team: str, window: str, m: str) -> Iterable[Slice]:
    return product(rows.owners(team, window), (window,), (m, ""))


# Rounds with at least one player on a weapon tier, by slice: n_ rounds are in `league_sums`.
@per_run
@cache
def tier_sums(conn: Connection) -> dict[Slice, Counter[str]]:
    out: dict[Slice, Counter[str]] = defaultdict(Counter)
    for team, window, m, sd, tier, n, won in round_reads.tier_rounds(conn, rows.counted(conn)):
        c = Counter({tier: n, f"{tier}_won": int(won or 0), f"{tier}_{sd}": n})
        for key in _slices(team, window, m):
            out[key].update(c)
    return out


# the weapons whose holders are listed: Marshal and Odin are held in too few rounds per holder
BLOCK_WEAPONS = frozenset({Weapon.operator, Weapon.outlaw, Weapon.judge})

type Who = tuple[str, str]  # ("player", id) or ("agent", name)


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
    found = round_reads.held_rounds(conn, rows.counted(conn), weapon)
    for team, window, m, sd, by, n, raw_held, won, held_won in found:
        held = int(raw_held or 0)
        c = Counter(n=n, held=held, won=int(won or 0), held_won=int(held_won or 0))
        c.update({f"n_{sd}": n, f"held_{sd}": held})
        if by in (BuyKind.half, BuyKind.full):
            c[f"gun_{sd}"] += held
        for key in _slices(team, window, m):
            out[key].update(c)
    return out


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
    for team, window, m, n, won in round_reads.openings(conn, rows.counted(conn), weapon):
        for key in _slices(team, window, m):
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


def _rate(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def _by_side(c: Counter[str], what: str) -> BySide:
    return BySide(**{sd: _rate(c[f"{what}_{sd}"], c[f"n_{sd}"]) for sd in BySide.model_fields})


# per agent, the player of the lineup with most rounds (ties by ID) on the latest map where one of
# them held it on that agent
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
    for agent, found in held.items():
        ours = {at: Counter({p: n for p, n in c.items() if p in names}) for at, c in found.items()}
        maps = {at: c for at, c in ours.items() if c}
        if not maps:
            continue
        latest = _latest(maps)
        who = max(sorted(maps[latest]), key=lambda p: maps[latest][p])
        out.append(
            LastHolder(
                agent=agent,
                player=names[who],
                maps=Share(count=played[agent][1], total=team_maps),
                last_map_holder=latest == newest,
            )
        )
    return sorted(out, key=lambda h: (-h.maps.count, h.agent))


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


# One team, window and map (or all maps) of one weapon: each method builds one part of the answer.
class Holds:
    def __init__(
        self, conn: Connection, key: Slice, weapon: Weapon, found: Iterable[tuple]
    ) -> None:
        self.conn, self.key, self.weapon = conn, key, weapon
        self.team, self.window, self.at = key
        self.side: dict[str, Counter[str]] = defaultdict(Counter)
        self.buy: dict[str, Counter[str]] = defaultdict(Counter)
        self.per_map: dict[str, Counter[str]] = defaultdict(Counter)
        self.total: Counter[str] = Counter()
        for m, sd, by, n, held, won, held_won in found:
            c = Counter(n=n, held=int(held or 0), won=int(won or 0), held_won=int(held_won or 0))
            for into in (self.side[sd], self.buy[by], self.per_map[m], self.total):
                into.update(c)
        self.names = rows.lineup(conn, self.team, self.window)
        played = maps_played(conn)[self.team, self.window]
        self.team_maps = played[self.at] if self.at else sum(played.values())
        self.own, self.others = self._own_and_others(league_sums(conn, weapon))
        self.agents = holder_agents(conn, weapon).get(key, {})
        self.blocks = blocks(conn, weapon).get(key, {}) if weapon in BLOCK_WEAPONS else {}

    # the team's counts and the league's on the same slice
    def _own_and_others(self, sums: dict[Slice, Counter[str]]) -> tuple[Counter[str], Counter[str]]:
        return sums.get(self.key, Counter()), rows.league(sums, *self.key)

    def _block(self, who: Who, maps: int) -> dict[str, Any]:
        own, total = self.blocks.get(who, Counter()), self.total
        return {
            "held": _rate(own["held"], total["held"]),
            "maps": _rate(maps, self.team_maps),
            "hold": BySide(**{p: _rate(own[p], self.side[p]["n"]) for p in BySide.model_fields}),
            "won_with": _rate(own["won"], own["held"]),
            "won_without": _rate(total["won"] - own["won"], total["n"] - own["held"]),
            "opening_duels": _rate(own["duels_won"], own["duels"]),
        }

    def by_agent(self) -> list[AgentHold]:
        if self.weapon not in BLOCK_WEAPONS:
            return []
        found = [
            AgentHold(agent=a, **self._block(("agent", a), maps))
            for a, (_, maps) in self.agents.items()
        ]
        return sorted(found, key=lambda a: (-a.held.count, a.agent))

    def by_player(self) -> list[PlayerHold]:
        if self.weapon not in BLOCK_WEAPONS:
            return []
        found = [
            PlayerHold(player=self.names[p], **self._block(("player", p), maps))
            for p, maps in holder_maps(self.conn, self.weapon).get(self.key, Counter()).items()
            if p in self.names
        ]
        return sorted(found, key=lambda p: (-p.held.count, p.player))

    def last_holders(self) -> list[LastHolder]:
        if self.weapon not in BLOCK_WEAPONS:
            return []
        held = agent_maps(self.conn, self.weapon).get(self.key, {})
        return _last_holders(held, self.agents, self.team_maps, self.names)

    def main_holder(self) -> str | None:
        rounds, _ = holders(self.conn, self.weapon).get(self.key, (Counter(), Counter()))
        top = ranked({self.names[p]: n for p, n in rounds.items() if p in self.names}, 1)
        return top[0][0] if top else None

    def changes_hands(self, at: str) -> Share:
        key = (self.team, self.window, at)
        _, changed = holders(self.conn, self.weapon).get(key, (Counter(), Counter()))
        return _rate(changed[True], changed[True] + changed[False])

    def by_map(self) -> list[MapHold]:
        found = [
            MapHold(map=m, hold=_rate(c["held"], c["n"]), changes_hands=self.changes_hands(m))
            for m, c in self.per_map.items()
        ]
        return sorted(found, key=lambda h: (-h.hold.total, h.map))

    def by_map_number(self) -> MapNumberHold:
        c = map_number_holds(self.conn, self.weapon).get(self.key, Counter())
        return MapNumberHold(
            early=_rate(c["held_False"], c["n_False"]), late=_rate(c["held_True"], c["n_True"])
        )

    def pickups(self) -> Share:
        c = pickup_rounds(self.conn, self.weapon).get(self.key, Counter())
        return _rate(c["x"], c["n"])

    def opening_duels(self) -> tuple[Share, Share]:
        own, others = self._own_and_others(openings(self.conn, self.weapon))
        return _rate(own["x"], own["n"]), _rate(others["x"], others["n"])

    def tiers(self) -> list[TierHold]:
        if self.weapon != Weapon.operator:
            return []
        mine, league = self._own_and_others(tier_sums(self.conn))
        return _tiers(mine, self.own, league, self.others)

    def league_ranks(self) -> list[AgentOperatorRank]:
        if self.weapon != Weapon.operator:
            return []
        return _rank_agents(league_agents(self.conn, self.weapon).get(self.window, Counter()))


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
    holds = Holds(conn, (team, window, at), weapon, found)
    side, buy, total, others = holds.side, holds.buy, holds.total, holds.others
    duels, league_duels = holds.opening_duels()
    return OperatorOut(
        tiers=holds.tiers(),
        last_holder=holds.last_holders(),
        holder_agents=holds.league_ranks(),
        hold=BySide(**{sd: _rate(side[sd]["held"], side[sd]["n"]) for sd in BySide.model_fields}),
        by_buy={b: _rate(buy[b]["held"], buy[b]["n"]) for b in BuyKind},
        main_holder=holds.main_holder(),
        changes_hands=holds.changes_hands(at),
        pickups=holds.pickups(),
        won_with=_rate(total["held_won"], total["held"]),
        won_without=_rate(total["won"] - total["held_won"], total["n"] - total["held"]),
        opening_duels=duels,
        league_opening_duels=league_duels,
        gun_buys=_by_side(holds.own, "gun"),
        league_hold=_by_side(others, "held"),
        league_gun_buys=_by_side(others, "gun"),
        league_won_with=_rate(others["held_won"], others["held"]),
        league_won_without=_rate(others["won"] - others["held_won"], others["n"] - others["held"]),
        by_map_number=holds.by_map_number(),
        by_map=holds.by_map(),
        by_agent=holds.by_agent(),
        by_player=holds.by_player(),
    )


def held_both(hold: BySide) -> Share:
    a, d = hold.attacker, hold.defender
    return Share(count=a.count + d.count, total=a.total + d.total)


def weapons_held(read: Callable[[Feature], object]) -> list[WeaponHeld]:
    out = []
    for w in Weapon:
        if body := read(weapon_feature(Feature.operator, w)):
            op = OperatorOut.model_validate(body)
            out.append(
                WeaponHeld(weapon=w, held=held_both(op.hold), league=held_both(op.league_hold))
            )
    return out
