# Two held-out tests on players, rolling by event: every event is forecast from the games that
# started before its first game. The likely holder of a weapon (the player on the agent that holds
# it most league-wide, against the team's earlier main holder) and a player's next agent (the last
# 20 maps ranked on the map, against the most played agent over all earlier maps). Hits are
# counted per series, and the bootstrap resamples whole series.

from bisect import bisect_left
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.evaluate.bootstrap import Found, share_gain
from val_scout.services.operator.holds import agent_holder

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping, Sequence
    from datetime import datetime

    from val_scout.services.operator.holds import AgentRates

LAST_MAPS = 20  # the pool test's window: a player's last maps, as the players answer
MIN_MAPS = 3  # earlier maps a player needs before a map of his is forecast
MIN_ROSTER = 5  # players on the roster of a forecast team-map
type Cell = tuple[str, str]  # (game, team)


class Played(NamedTuple):
    game: str
    team: str
    series: str
    event: str
    map: str
    at: datetime
    player: str
    agent: str


class Tested(NamedTuple):
    found: Found
    games: int  # distinct maps in the test


def _starts(played: Sequence[Played]) -> dict[str, datetime]:
    out: dict[str, datetime] = {}
    for p in played:
        out[p.event] = min(out.get(p.event, p.at), p.at)
    return out


def _events(played: Sequence[Played]) -> list[tuple[datetime, str]]:
    return sorted((at, event) for event, at in _starts(played).items())


# Each team-map with one holder in some rounds: the agent rule names the roster player whose latest
# earlier agent holds the weapon most league-wide (rates before the event); the baseline is the
# roster player who held it most in the team's earlier maps (the agent rule's pick when none did).
# x, n: rounds with the one holder where the rule named him; bx: the baseline.
def holder_test(
    played: Sequence[Played],
    sole: Mapping[Cell, Counter[str]],
    held: Mapping[Cell, Counter[str]],
    rates: AgentRates,
) -> Tested:
    roster: dict[Cell, dict[str, str]] = defaultdict(dict)
    for p in played:
        roster[p.game, p.team][p.player] = p.agent
    at = {(p.game, p.team): p.at for p in played}
    by_time = sorted(roster, key=lambda c: (at[c], c))
    team_held: dict[str, Counter[str]] = defaultdict(Counter)
    latest: dict[str, str] = {}
    seen = 0
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    games: set[str] = set()
    series = {p.game: p.series for p in played}
    event = {p.game: p.event for p in played}
    for cut, name in _events(played):
        while seen < len(by_time) and at[by_time[seen]] < cut:  # the games before the event
            cell = by_time[seen]
            team_held[cell[1]].update(held.get(cell, {}))
            latest.update(roster[cell])
            seen += 1
        for cell in (c for c in by_time if event[c[0]] == name and c in sole):
            players = roster[cell]
            known = {who: latest[who] for who in players if who in latest}
            if len(players) < MIN_ROSTER or not known:
                continue
            pick = agent_holder(known, lambda a, at=cut: rates.before(a, at))
            if pick is None:
                continue
            earlier = {who: team_held[cell[1]][who] for who in players if team_held[cell[1]][who]}
            base = max(earlier, key=lambda who: (earlier[who], who)) if earlier else pick
            counts = sole[cell]
            row = out[series[cell[0]]]
            row[0] += counts[pick]
            row[1] += sum(counts.values())
            row[2] += counts[base]
            row[3] += sum(counts.values())
            games.add(cell[0])
    return Tested(share_gain(out), len(games))


# Each player-map with 3+ earlier maps: the agent ranked first by his last 20 maps, those on this
# map before the rest, against the agent he played most over every earlier map. x, n: player-maps.
def pool_test(played: Sequence[Played]) -> Tested:
    by_player: dict[str, list[Played]] = defaultdict(list)
    for p in sorted(played, key=lambda p: (p.at, p.game)):
        by_player[p.player].append(p)
    starts = _starts(played)
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    games: set[str] = set()
    for mine in by_player.values():
        times = [p.at for p in mine]
        for p in mine:
            cut = starts[p.event]
            earlier = mine[: bisect_left(times, cut)]
            if len(earlier) < MIN_MAPS:
                continue
            last = earlier[-LAST_MAPS:]
            anywhere = Counter(q.agent for q in last)
            on_map = Counter(q.agent for q in last if q.map == p.map)
            score = {a: 10 * on_map[a] + n for a, n in anywhere.items()} if on_map else anywhere
            top = min(score, key=lambda a: (-score[a], a))
            most = Counter(q.agent for q in earlier)
            base = min(most, key=lambda a: (-most[a], a))
            row = out[p.series]
            row[0] += top == p.agent
            row[1] += 1
            row[2] += base == p.agent
            row[3] += 1
            games.add(p.game)
    return Tested(share_gain(out), len(games))


def from_rows(found: Iterable[tuple]) -> list[Played]:
    return [Played(*r) for r in found]
