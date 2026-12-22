# Forecast from games before each event. Rule: of the latest map's players, the one whose agent the
# league held the weapon on most often. Baseline: of them, who held it in most earlier rounds.

from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.evaluate.bootstrap import ratio, resampled
from val_scout.evaluate.notes import repeat_note
from val_scout.evaluate.walk import by_event, games_info
from val_scout.schemas.enums import HabitTest, Weapon

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import RepeatNote


class Game(NamedTuple):
    game: str
    series: str
    event: str
    at: datetime
    team: str
    agents: dict[str, tuple[int, int]]  # agent -> player-rounds, rounds the weapon was held
    players: dict[str, tuple[str, int]]  # player -> his agent, rounds he held the weapon


def _top(scores: dict[str, float]) -> str | None:
    best = max(scores.values(), default=0)
    return min((a for a, s in scores.items() if s == best), default=None) if best > 0 else None


def holdout(games: Iterable[Game]) -> RepeatNote:
    played = sorted(games, key=lambda m: (m.at, m.game, m.team))
    league: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    mine: dict[tuple[str, str], int] = defaultdict(int)
    roster: dict[str, dict[str, tuple[str, int]]] = {}
    by_series: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))
    teams: set[str] = set()
    hit = [0, 0]
    for earlier, event in by_event(played):
        for g in earlier:
            roster[g.team] = g.players
            for agent, (rounds, held) in g.agents.items():
                league[agent][0] += held
                league[agent][1] += rounds
            for player, (_, held) in g.players.items():
                mine[g.team, player] += held
        for g in event:
            target = _top({p: held for p, (_, held) in g.players.items()})
            last = roster.get(g.team)
            if target is None or not last:
                continue
            rates = {
                p: league[agent][0] / league[agent][1]
                for p, (agent, _) in last.items()
                if league[agent][1]
            }
            named = _top(rates)
            usual = _top({p: mine[g.team, p] for p in last})
            gain, n = by_series[g.series]
            by_series[g.series] = (gain + (named == target) - (usual == target), n + 1)
            teams.add(g.team)
            hit[0] += named == target
            hit[1] += 1
    return repeat_note(
        HabitTest.share_gain,
        resampled(by_series, ratio).with_counts((hit[0], hit[1], 0, 0)),
        teams=len(teams),
        maps=hit[1],
    )


def run(conn: Connection, u: Subquery, weapon: Weapon) -> RepeatNote:
    info = games_info(conn, u)
    players: dict[tuple[str, str], dict[str, tuple[str, int]]] = defaultdict(dict)
    agents: dict[tuple[str, str], dict[str, tuple[int, int]]] = defaultdict(dict)
    for game, team, player, agent, rounds, raw_held in evaluation_reads.agent_rounds(
        conn, u, weapon
    ):
        held = int(raw_held or 0)
        players[game, team][player] = (agent, held)
        had_rounds, had_held = agents[game, team].get(agent, (0, 0))
        agents[game, team][agent] = (had_rounds + rounds, had_held + held)
    return holdout(
        Game(game, *info[game, team], team, found, players[game, team])
        for (game, team), found in agents.items()
        if (game, team) in info
    )
