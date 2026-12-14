# Loadouts record the sniper (or Odin) each player held at the end of the buy phase; every reader
# takes the weapon, the Operator by default in the routes.

from bisect import bisect_left
from collections import Counter, defaultdict
from datetime import UTC, datetime
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.floor import keep_group, one_game
from val_scout.core.order import ranked
from val_scout.core.rules import HOLDER_TESTS
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Feature, Unit, Weapon, weapon_feature
from val_scout.schemas.operator import AgentHold, BySide, MapHold, OperatorOut, WeaponHeld
from val_scout.services import rows
from val_scout.services.players import Pools, pools

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Mapping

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


_OLDEST = datetime.min.replace(tzinfo=UTC)  # a map without a time counts as the oldest


# The league's rate of holding the weapon per agent, as it stood before a date: rounds held over
# rounds played in kept games strictly before it, so a window never reads games after its end.
class AgentRates:
    def __init__(self, found: Iterable[tuple[datetime | None, str, int, int]]) -> None:
        by_agent: dict[str, list[tuple[datetime, int, int]]] = defaultdict(list)
        for at, agent, held, n in sorted(found, key=lambda r: (r[0] or _OLDEST, r[1])):
            by_agent[agent].append((at or _OLDEST, held, n))
        self.times = {a: [at for at, _, _ in held_in] for a, held_in in by_agent.items()}
        self.totals: dict[str, list[tuple[int, int]]] = {}
        for agent, held_in in by_agent.items():
            held = n = 0
            self.totals[agent] = []
            for _, x, played in held_in:
                held, n = held + x, n + played
                self.totals[agent].append((held, n))

    # `cutoff` None: every game
    def before(self, agent: str, cutoff: datetime | None) -> float:
        times = self.times.get(agent, [])
        i = len(times) if cutoff is None else bisect_left(times, cutoff)
        if not i:
            return 0.0
        held, n = self.totals[agent][i - 1]
        return held / n if n else 0.0


@per_run
@cache
def agent_rates(conn: Connection, weapon: Weapon = Weapon.operator) -> AgentRates:
    found = round_reads.agent_holds(conn, rows.kept(conn), weapon)
    return AgentRates((at, agent, int(held or 0), n) for at, agent, held, n in found)


# The player whose current agent holds the weapon most league-wide, ties by handle (agents: handle
# to agent).
def agent_holder(agents: Mapping[str, str], rate: Callable[[str], float]) -> str | None:
    best = [(-rate(agent), who) for who, agent in agents.items()]
    return min(best)[1] if best else None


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
    found_pools = pools(conn).get((team, window, at), Pools())
    named = found_pools.maps
    names = rows.handles(conn)
    top = ranked({(p not in names, names.get(p, ""), p or ""): n for p, n in held_by.items()}, 1)
    leader = top[0][0][2] if top else None
    # an unnamed leader is never replaced by a runner-up, whatever the rule
    holder = names.get(leader) if leader in named else None
    by_agent_rule = weapon in HOLDER_TESTS and holder is not None
    if by_agent_rule:
        # the agent of each player's latest map in the slice, the league's rates as of its end
        rates = agent_rates(conn, weapon)
        current = {
            names[p]: found_pools.latest[p][1]
            for p in found_pools.maps
            if p in names and p in found_pools.latest
        }
        holder = agent_holder(current, lambda a: rates.before(a, found_pools.ended)) or holder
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
        main_holder=holder,
        # held out by event with the latest agent known, the agent rule only ties the earlier
        # holder (docs/features.md): a count, never a forecast
        holder_evidence=Evidence.history if holder else None,
        holder_test=HOLDER_TESTS[weapon] if by_agent_rule else None,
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
