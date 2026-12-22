# Uses the served rule (`side_spots`). Hit: in a later map of the event the owner, on the spot's
# agent, casts there again before PLAYER_SETUP_T. Baseline: other teams' maps with that agent.

from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.rules import PLAYER_SETUP_T, SPOT_PLACEABLE_TEST, SPOT_PLAYER_TEST
from val_scout.core.windows import ALL
from val_scout.evaluate.bootstrap import share_gain
from val_scout.evaluate.player_holdout import Played, Tested, starts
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
from val_scout.services.spots.shares import (
    AgentRounds,
    LeagueRounds,
    games_of,
    played_index,
    shares_of,
)

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

    from sqlalchemy import Connection

    from val_scout.core.points import Point
    from val_scout.schemas.evaluation import RepeatNote
    from val_scout.schemas.spots import Spot

type Counts = dict[str, dict[str, list[int]]]  # test -> series -> x, n, league x, league n
type Maps = dict[str, set[str]]

SIDES = (Side.attacker, Side.defender)


def _league_games(before: spots.Place, fast: list, spot: Spot, at: Point, team: str) -> list[int]:
    played = played_index(before.base, spot.side).get(spot.agent, AgentRounds())
    hits = league_hits_by_spot(
        side_index(fast, spot.side), team, [AbilityPoint(spot.ability, at.x, at.y)], UTILITY_RADIUS
    )
    found = shares_of([spot.agent], hits, [LeagueRounds(played, games_of(before.base, team))])[0][
        "games"
    ]
    return [found["count"], found["total"]]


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
                x, n = _league_games(before, fast, s, pt, team)
                for g in observed:
                    row = out[test][series[g]]
                    row[0] += g in again
                    row[1] += 1
                    row[2] += x
                    row[3] += n
                seen[test].update(observed)
    return {t: dict(v) for t, v in out.items()}, dict(seen)


def notes(by_map: Iterable[tuple[Counts, Maps]]) -> dict[str, RepeatNote]:
    counts: Counts = defaultdict(lambda: defaultdict(lambda: [0, 0, 0, 0]))
    maps: Maps = defaultdict(set)
    for found, seen in by_map:
        for test, by_series in found.items():
            for series, row in by_series.items():
                total = counts[test][series]
                counts[test][series] = [a + b for a, b in zip(total, row, strict=True)]
        for test, games in seen.items():
            maps[test] |= games
    return {
        test: Tested(share_gain(counts[test]), len(maps[test])).note()
        for test in (SPOT_PLAYER_TEST, SPOT_PLACEABLE_TEST)
    }
