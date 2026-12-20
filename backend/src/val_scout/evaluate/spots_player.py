# The player tier of the spots, held out by event: every event is forecast from the games that
# started before its first game, with the served rule itself (`side_spots`, so the habit test, the
# one named owner and the setup time are the served ones). A spot with an owner is a hit in a later
# map of the event where its owner plays the spot's agent when he casts the ability there again
# before PLAYER_SETUP_T; the baseline is the share of other teams' maps with the agent that have
# such a cast there. Hits are counted per series, and the bootstrap resamples whole series.

from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.rules import PLAYER_SETUP_T, SPOT_PLACEABLE_TEST, SPOT_PLAYER_TEST
from val_scout.core.windows import ALL
from val_scout.evaluate.player_holdout import Played, starts
from val_scout.schemas.enums import Side
from val_scout.services import rows
from val_scout.services.spots import build as spots
from val_scout.services.spots.cluster import (
    UTILITY_RADIUS,
    AbilityPoint,
    casts_by_team,
    league_hits_by_spot,
    side_index,
)
from val_scout.services.spots.shares import AgentRounds, TeamRounds, played_index, shares_of

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection

    from val_scout.core.points import Point
    from val_scout.schemas.spots import Spot

type Counts = dict[str, dict[str, list[int]]]  # test -> series -> x, n, league x, league n
type Maps = dict[str, set[str]]  # test -> the maps behind it

SIDES = (Side.attacker, Side.defender)


def _league_games(before: spots.Place, fast: list, spot: Spot, at: Point, team: str) -> list[int]:
    played = played_index(before.base, spot.side).get(spot.agent, AgentRounds())
    hits = league_hits_by_spot(
        side_index(fast, spot.side), team, [AbilityPoint(spot.ability, at.x, at.y)], UTILITY_RADIUS
    )
    found = shares_of([spot.agent], hits, [TeamRounds(played, team, own=False)])[0]["games"]
    return [found["count"], found["total"]]


# one map's counts, to be added over the maps
def of_map(conn: Connection, m: str, played: Sequence[Played]) -> tuple[Counts, Maps]:
    handles = rows.handles(conn)
    at = {p.game: p.at for p in played}
    series = {p.game: p.series for p in played}
    agent_of: dict[tuple[str, str], dict[str, str]] = defaultdict(dict)
    games: dict[tuple[str, str], list[str]] = defaultdict(list)  # (event, team) -> maps
    for p in played:
        agent_of[p.game, p.team][handles.get(p.player, "")] = p.agent
        if p.map == m and p.game not in games[p.event, p.team]:
            games[p.event, p.team].append(p.game)
    place = spots.place(conn, ALL, m)
    placed_by_team = casts_by_team(place.casts)
    out: Counts = defaultdict(lambda: defaultdict(lambda: [0, 0, 0, 0]))
    seen: Maps = defaultdict(set)
    for event, cut in sorted(starts(played).items(), key=lambda e: (e[1], e[0])):
        teams = {team: g for (e, team), g in games.items() if e == event}
        if not teams:
            continue
        before = spots.Place(
            [c for c in place.casts if at.get(c.game_id, cut) < cut],
            [b for b in place.base if at.get(b.game_id, cut) < cut],
            {},
        )
        fast = [c for c in before.casts if c.t is not None and c.t < PLAYER_SETUP_T]
        for team, later in sorted(teams.items()):
            earlier = casts_by_team(before.casts).get(team, [])
            if not earlier:
                continue
            own = spots.own_casts(earlier)
            owned = [
                (s, pt)
                for side in SIDES
                for s, pt in spots.side_spots(before, team, side, m, own)
                if s.owner
            ]
            for s, pt in owned:
                observed = [g for g in later if agent_of[g, team].get(s.owner or "") == s.agent]
                if not observed:
                    continue
                again = {
                    c.game_id
                    for c in placed_by_team.get(team, [])
                    if c.game_id in observed
                    and c.player == s.owner
                    and c.side == s.side
                    and c.ability == s.ability
                    and c.t is not None
                    and c.t < PLAYER_SETUP_T
                    and c.x is not None
                    and c.y is not None
                    and (c.x - pt.x) ** 2 + (c.y - pt.y) ** 2 < UTILITY_RADIUS**2
                }
                placeable = own.cls.get(s.ability) == "placeable" and s.side == Side.defender
                test = SPOT_PLACEABLE_TEST if placeable else SPOT_PLAYER_TEST
                for g in observed:
                    row = out[test][series[g]]
                    row[0] += g in again
                    row[1] += 1
                seen[test].update(observed)
                x, n = _league_games(before, fast, s, pt, team)
                first = out[test][series[observed[0]]]
                first[2] += x
                first[3] += n
    return {t: dict(v) for t, v in out.items()}, dict(seen)
