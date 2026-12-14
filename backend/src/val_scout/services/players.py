# Players count only in units (team x map x event) where they played MIN_GAMES maps.

from collections import Counter, defaultdict
from datetime import UTC, datetime
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.floor import MIN_GAMES
from val_scout.core.order import ranked
from val_scout.core.rules import AGENT_POOL_TEST
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Unit
from val_scout.schemas.players import AgentRate, Player, PlayersOut
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

_OLDEST = datetime.min.replace(tzinfo=UTC)  # a map without a time counts as the oldest
SHOWN = 7  # players listed, most maps first
# held out (research archive): agents ranked by a player's last 20 maps on the prepared map put the
# next pick first in 34.4% of player-maps against 25.3% for all earlier maps (+0.091 [+0.077,
# +0.106]); with none of the last 20 on the map the ranking falls back to all the last 20
LAST_MAPS = 20


class Pools:
    def __init__(self) -> None:
        self.maps: Counter[str] = Counter()  # player -> maps
        self.agents: dict[str, Counter[str]] = defaultdict(Counter)  # player -> agent -> maps
        self.team_maps = 0
        self.last: dict[str, Counter[str]] = defaultdict(
            Counter
        )  # player -> agent -> maps, last 20 (all maps slice)
        self.last_on: dict[str, Counter[str]] = defaultdict(
            Counter
        )  # the same, on this slice's map only
        # player -> ((start, game), agent) of the latest map of the slice; the slice's last start
        self.latest: dict[str, tuple[tuple[datetime, str], str]] = {}
        self.ended: datetime | None = None

    # the player's latest map with an agent, and the slice's last start
    def played(self, player: str, agent: str | None, at_game: tuple[datetime, str]) -> None:
        if agent is not None and (player not in self.latest or at_game > self.latest[player][0]):
            self.latest[player] = (at_game, agent)
        if self.ended is None or at_game[0] > self.ended:
            self.ended = at_game[0]


type Slice = tuple[str, str, str]  # team, window, map ("" for all maps)


@per_run
@cache
def pools(conn: Connection) -> dict[Slice, Pools]:
    k = rows.kept(conn)
    out: dict[Slice, Pools] = defaultdict(Pools)
    seen: set[tuple[str, str, str, str]] = set()
    played: dict[tuple[str, str, str], dict[str, tuple]] = defaultdict(dict)
    for team, window, player, agent, game, m, started in round_reads.player_maps(
        conn, k, MIN_GAMES
    ):
        played[team, window, player][game] = (started or _OLDEST, game, m, agent)
        first = (team, window, player, game) not in seen
        seen.add((team, window, player, game))
        for at in ("", m):
            out[team, window, at].played(player, agent, (started or _OLDEST, game))
            if first:
                out[team, window, at].maps[player] += 1
            if agent is not None:
                out[team, window, at].agents[player][agent] += 1
    for (team, window, player), found in played.items():
        for _, _, m, agent in sorted(found.values())[-LAST_MAPS:]:
            if agent is None:
                continue
            out[team, window, ""].last[player][agent] += 1
            out[team, window, m].last_on[player][agent] += 1
    for team, window, m, n in round_reads.map_counts(conn, k):
        out[team, window, m].team_maps = n
        out[team, window, ""].team_maps += n
    return out


# With a map: by the player's last maps on it (every one of the last maps when none was there),
# then by all the player's maps on it; x and n stay the maps on that map.
def _ranked(p: Pools, anywhere: Pools, player: str, map_name: str | None) -> list[tuple[str, int]]:
    counts = p.agents[player]
    if not map_name:
        return ranked(counts)
    recent = p.last_on[player] or anywhere.last[player]
    return sorted(counts.items(), key=lambda kv: (-recent[kv[0]], -kv[1], kv[0]))


def build(
    conn: Connection, team: str, window: str, map_name: str | None = None
) -> PlayersOut | None:
    p = pools(conn).get((team, window, map_name or ""))
    if p is None:
        return None
    anywhere = pools(conn)[team, window, ""]
    names = rows.handles(conn)
    players = [
        Player(
            name=names[player],
            maps=Rate(x=n, n=p.team_maps, unit=Unit.maps),
            agents=[
                AgentRate(agent=a, maps=Rate(x=k, n=n, unit=Unit.maps))
                for a, k in _ranked(p, anywhere, player, map_name)
            ],
        )
        for player, n in p.maps.items()
        if player in names
    ]
    return PlayersOut(
        players=sorted(players, key=lambda x: (-x.maps.x, x.name))[:SHOWN],
        evidence=Evidence.repeats if map_name else Evidence.history,
        test=AGENT_POOL_TEST if map_name else None,
    )
