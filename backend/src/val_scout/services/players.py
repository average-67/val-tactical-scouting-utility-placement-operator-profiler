from collections import Counter, defaultdict
from datetime import UTC, datetime
from functools import lru_cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.players import AgentRate, Player, PlayersOut
from val_scout.services import fights, lurk, next_agents, rows, traits, utility_use

if TYPE_CHECKING:
    from sqlalchemy import Connection

_OLDEST = datetime.min.replace(tzinfo=UTC)  # a map without a time counts as the oldest
SHOWN = 7
# held out: agents ranked by a player's last 20 maps on the prepared map beat all earlier maps
# at the next pick; with none of the last 20 on the map, all of the last 20 are ranked
LAST_MAPS = 20


class Pools:
    def __init__(self) -> None:
        self.maps: Counter[str] = Counter()  # player -> maps
        self.agents: dict[str, Counter[str]] = defaultdict(Counter)  # player -> agent -> maps
        self.rounds: Counter[str] = Counter()  # player -> rounds played
        self.first: Counter[str] = Counter()  # player -> rounds with the round's first kill
        self.team_maps = 0
        self.last: dict[str, Counter[str]] = defaultdict(
            Counter
        )  # player -> agent -> maps, last 20 (all maps slice)
        self.last_on: dict[str, Counter[str]] = defaultdict(
            Counter
        )  # the same, on this slice's map only


type Slice = tuple[str, str]  # window, map ("" for all maps)


# one team at a time: every line-up of every team at once takes more than 2 GB
@per_run
@lru_cache(maxsize=1)
def pools(conn: Connection, team: str) -> dict[Slice, Pools]:
    k = rows.kept(conn)
    out: dict[Slice, Pools] = defaultdict(Pools)
    seen: set[tuple[str, str, str]] = set()
    played: dict[tuple[str, str], dict[str, tuple]] = defaultdict(dict)
    for window, player, agent, game, m, started in round_reads.player_maps(conn, k, team):
        played[window, player][game] = (started or _OLDEST, game, m, agent)
        first = (window, player, game) not in seen
        seen.add((window, player, game))
        for at in ("", m):
            if first:
                out[window, at].maps[player] += 1
            if agent is not None:
                out[window, at].agents[player][agent] += 1
    _add_last(played, out)
    for window, m, player, n, first in round_reads.player_openings(conn, k, team):
        for at in ("", m):
            out[window, at].rounds[player] += n
            out[window, at].first[player] += first
    for _, window, m, _, n in round_reads.map_records(conn, k, team):
        out[window, m].team_maps = n
        out[window, ""].team_maps += n
    return out


def _add_last(played: dict[tuple[str, str], dict[str, tuple]], out: dict[Slice, Pools]) -> None:
    for (window, player), found in played.items():
        for _, _, m, agent in sorted(found.values())[-LAST_MAPS:]:
            if agent is not None:
                out[window, ""].last[player][agent] += 1
                out[window, m].last_on[player][agent] += 1


# On a map: by the player's last maps on it (every one of the last maps when none was there),
# then by all the player's maps on it; `val-scout evaluate` scores the first of them.
def rank_on_map(
    on_map: Counter[str], last_on: Counter[str], last: Counter[str]
) -> list[tuple[str, int]]:
    recent = last_on or last
    return sorted(on_map.items(), key=lambda kv: (-recent[kv[0]], -kv[1], kv[0]))


def _ranked(p: Pools, anywhere: Pools, player: str, map_name: str | None) -> list[tuple[str, int]]:
    counts = p.agents[player]
    if not map_name:
        return ranked(counts)
    return rank_on_map(counts, p.last_on[player], anywhere.last[player])


def build(
    conn: Connection, team: str, window: str, map_name: str | None = None
) -> PlayersOut | None:
    found = pools(conn, team)
    p = found.get((window, map_name or ""))
    if p is None or not p.maps:
        return None
    anywhere = found[window, ""]
    names = rows.handles(conn)
    utility = utility_use.build(conn, team, window, map_name)
    players = []
    for player, n in p.maps.items():
        if player not in names:
            continue
        # the Operator figures are over every map of the window
        stood = None if map_name else traits.operator_survival(conn, team, window, player)
        f = fights.build(conn, team, window, player, map_name)
        on = f.agents if f else {}
        players.append(
            Player(
                name=names[player],
                played=Share(count=n, total=p.team_maps),
                agents=[
                    AgentRate(
                        agent=a,
                        games=Share(count=k, total=n),
                        won=on[a][0] if a in on else None,
                        fights=on[a][1] if a in on else None,
                    )
                    for a, k in _ranked(p, anywhere, player, map_name)
                ],
                rounds=p.rounds[player],
                opening=Share(count=p.first[player], total=p.rounds[player]),
                lurks=lurk.build(conn, team, window, player, map_name),
                operator_survival=stood.rate if stood else None,
                league_operator_survival=stood.league if stood else None,
                fights=f.fights if f else None,
                sides=f.sides if f else [],
                maps=f.maps if f else [],
                guns=f.guns if f else [],
                weapon_kills=f.weapon_kills if f else [],
                trades=f.trades if f else [],
                big_rounds=f.big_rounds if f else None,
                utility=utility.get(player),
            )
        )
    five, last = next_agents.build(conn, team, map_name) if map_name else ([], None)
    return PlayersOut(
        players=sorted(players, key=lambda x: (-x.played.count, x.name))[:SHOWN],
        gun_wins=fights.gun_wins(conn, team, window, map_name),
        utility=utility.get(utility_use.WHOLE_TEAM),
        next_five=five,
        next_last=last,
    )
