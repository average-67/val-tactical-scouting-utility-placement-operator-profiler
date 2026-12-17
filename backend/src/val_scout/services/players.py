from collections import Counter, defaultdict
from datetime import UTC, datetime
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.order import ranked
from val_scout.core.rules import AGENT_POOL_TEST, FOLLOW_LEAST, FOLLOW_SHRINK, FOLLOW_TEST
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Unit
from val_scout.schemas.players import AgentRate, FollowUp, Player, PlayersOut
from val_scout.services import rows, traits

if TYPE_CHECKING:
    from sqlalchemy import Connection

_OLDEST = datetime.min.replace(tzinfo=UTC)  # a map without a time counts as the oldest
SHOWN = 7  # players listed, most maps first
# held out (docs/evaluation.md): agents ranked by a player's last 20 maps on the prepared map put
# the next pick first in 3180/9586 player-maps (33%) against 25% for all earlier maps (+0.086
# [+0.077, +0.095]); with none of the last 20 on the map the ranking falls back to all the last 20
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


type Slice = tuple[str, str, str]  # team, window, map ("" for all maps)


@per_run
@cache
def pools(conn: Connection) -> dict[Slice, Pools]:
    k = rows.kept(conn)
    out: dict[Slice, Pools] = defaultdict(Pools)
    seen: set[tuple[str, str, str, str]] = set()
    played: dict[tuple[str, str, str], dict[str, tuple]] = defaultdict(dict)
    for team, window, player, agent, game, m, started in round_reads.player_maps(conn, k):
        played[team, window, player][game] = (started or _OLDEST, game, m, agent)
        first = (team, window, player, game) not in seen
        seen.add((team, window, player, game))
        for at in ("", m):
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


type Casts = dict[str, tuple[int, int]]  # ability -> follow-ups, casts


# per slice: each player's casts by ability; and the slice's total by ability over every team
@per_run
@cache
def follow_ups(conn: Connection) -> tuple[dict[Slice, dict[str, Casts]], dict[Slice, Casts]]:
    own: dict[Slice, dict[str, Casts]] = defaultdict(lambda: defaultdict(dict))
    total: dict[Slice, Casts] = defaultdict(dict)
    for team, window, m, player, ability, x, n in round_reads.follow_ups(conn, rows.kept(conn)):
        for at in ("", m):
            for found, key in (
                (own[team, window, at][player], ability),
                (total["", window, at], ability),
            ):
                x0, n0 = found.get(key, (0, 0))
                found[key] = (x0 + int(x or 0), n0 + n)
    return own, total


def _follow(conn: Connection, team: str, window: str, at: str, player: str) -> list[FollowUp]:
    own, total = follow_ups(conn)
    mine = own.get((team, window, at), {})
    league_at = rows.league_window(conn, team, window)
    out = []
    for ability, (x, n) in sorted(mine.get(player, {}).items(), key=lambda kv: (-kv[1][1], kv[0])):
        if n < FOLLOW_LEAST:
            continue
        # every other team's casts: the league window's total minus this team's players' in it
        lx, ln = total["", league_at, at].get(ability, (0, 0))
        for casts in own.get((team, league_at, at), {}).values():
            lx, ln = lx - casts.get(ability, (0, 0))[0], ln - casts.get(ability, (0, 0))[1]
        out.append(
            FollowUp(
                ability=ability,
                rate=Rate(x=x, n=n, unit=Unit.casts),
                league=Rate(x=lx, n=ln, unit=Unit.casts),
                shrunk=round((x + FOLLOW_SHRINK * lx / ln) / (n + FOLLOW_SHRINK), 3)
                if ln
                else None,
                evidence=Evidence.history,
                test=FOLLOW_TEST,
            )
        )
    return out


# With a map: by the player's last maps on it (every one of the last maps when none was there),
# then by all the player's maps on it; x and n stay the maps on that map.
def _ranked(p: Pools, anywhere: Pools, player: str, map_name: str | None) -> list[tuple[str, int]]:
    counts = p.agents[player]
    if not map_name:
        return ranked(counts)
    recent = p.last_on[player] or anywhere.last[player]
    return sorted(counts.items(), key=lambda kv: (-recent[kv[0]], -kv[1], kv[0]))


def build(  # noqa: PLR0913, PLR0917 - two markers of two tests
    conn: Connection,
    team: str,
    window: str,
    map_name: str | None = None,
    survived: Evidence = Evidence.untested,
    pool: Evidence = Evidence.history,
) -> PlayersOut | None:
    p = pools(conn).get((team, window, map_name or ""))
    if p is None:
        return None
    anywhere = pools(conn)[team, window, ""]
    names = rows.handles(conn)
    players = [
        Player(
            name=names[player],
            played=Rate(x=n, n=p.team_maps, unit=Unit.maps),
            agents=[
                AgentRate(agent=a, maps=Rate(x=k, n=n, unit=Unit.maps))
                for a, k in _ranked(p, anywhere, player, map_name)
            ],
            traits=[] if map_name else traits.build(conn, team, window, player, survived),
            follow_ups=_follow(conn, team, window, map_name or "", player),
            evidence=pool if map_name else Evidence.history,
            test=AGENT_POOL_TEST if map_name else None,
        )
        for player, n in p.maps.items()
        if player in names
    ]
    return PlayersOut(players=sorted(players, key=lambda x: (-x.played.x, x.name))[:SHOWN])
