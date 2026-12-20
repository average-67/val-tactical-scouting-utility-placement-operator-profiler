from collections import defaultdict
from typing import TYPE_CHECKING, Any

from val_scout.core.rules import (
    REGULATION_ROUNDS,
    ROUND_CELL_MIN,
    ROUND_SHRINK,
    ROUND_SIDE_MIN,
    TURNING_ROUNDS,
)
from val_scout.schemas.enums import RoundWinner
from val_scout.schemas.history import HistoryRound

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

SECONDS_PER_DAY = 86400
MATCH_POINT = 12  # rounds won: from it, in regulation, the score state is match point

type Key = tuple[str, int, str]  # game, round, team


# the score state of a team before a round, as the tested model reads it
def _state(won: int, lost: int, rnd: int) -> str:
    if max(won, lost) >= MATCH_POINT and rnd <= REGULATION_ROUNDS:
        return "mp"
    return "ahead" if won > lost else "behind" if won < lost else "level"


# every team-round with a known pair of buys as (day, series, game, round, team, cell, row), where
# the cell is (side, own buy, the other team's buy, score state before the round)
def _units(found: Sequence[Any]) -> list[tuple]:
    firsts: dict[str, float] = {}
    for r in found:
        at = r.started_at.timestamp() if r.started_at else 0.0
        firsts[r.series_id] = min(firsts.get(r.series_id, at), at)
    by_round: dict[tuple[str, int], dict[str, Any]] = defaultdict(dict)
    for r in found:
        by_round[r.game_id, r.round][r.team_id] = r
    units = []
    for (game, team), rs in by_team(found).items():
        won = lost = 0
        for r in rs:
            other = next((o for t, o in by_round[game, r.round].items() if t != team), None)
            if r.buy is not None and other is not None and other.buy is not None:
                cell = (r.side, r.buy, other.buy, _state(won, lost, r.round))
                units.append(
                    (
                        int(firsts[r.series_id] // SECONDS_PER_DAY),
                        r.series_id,
                        game,
                        r.round,
                        team,
                        cell,
                        r,
                    )
                )
            won, lost = won + bool(r.won), lost + (not r.won)
    return sorted(units, key=lambda u: u[:5])


# The tested round model (the `round_chance` row of /accuracy): the league's share of won
# team-rounds in the cell, taken over the rounds of earlier days only, shrunk to the league's win
# share of the side with ROUND_SHRINK pseudo-rounds. No chance (absent from the result) while the
# cell has under ROUND_CELL_MIN or the side under ROUND_SIDE_MIN earlier rounds, or when a buy is
# unknown. Key: (game, round, team).
def chances(found: Sequence[Any]) -> dict[Key, float]:
    league: dict[tuple, list[int]] = defaultdict(lambda: [0, 0])
    sides: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    out: dict[Key, float] = {}
    for _, batch in _days(_units(found)):
        for _, _, game, rnd, team, cell, r in batch:
            cell_won, cell_n = league[cell]
            side_won, side_n = sides[r.side]
            if cell_n >= ROUND_CELL_MIN and side_n >= ROUND_SIDE_MIN:
                prior = ROUND_SHRINK * side_won / side_n
                out[game, rnd, team] = (cell_won + prior) / (cell_n + ROUND_SHRINK)
        for _, _, _, _, _, cell, r in batch:
            for tally in (league[cell], sides[r.side]):
                tally[0] += bool(r.won)
                tally[1] += 1
    return out


def _days(units: Sequence[tuple]) -> list[tuple[int, list[tuple]]]:
    days: dict[int, list[tuple]] = defaultdict(list)
    for u in units:
        days[u[0]].append(u)
    return sorted(days.items())


# the team-rounds of each (game, team), in round order
def by_team(found: Iterable[Any]) -> dict[tuple[str, str], list[Any]]:
    out: dict[tuple[str, str], list[Any]] = defaultdict(list)
    for r in sorted(found, key=lambda r: r.round):
        out[r.game_id, r.team_id].append(r)
    return out


# one map from the team's side: every round with its winner and the team's chance before it, in
# percent (null when the model gave none); `turning` marks the TURNING_ROUNDS rounds the model
# called least likely for the winner, when that was under 50%
def strip(
    mine: Sequence[Any], game: str, team: str, opponent: str, chance: dict[Key, float]
) -> list[HistoryRound]:
    winner_chance = {}
    for r in mine:
        p = chance.get((game, r.round, team if r.won else opponent))
        if p is not None and p < 0.5:  # noqa: PLR2004 - under even: the round was called against its winner
            winner_chance[r.round] = p
    turning = {n for _, n in sorted((p, n) for n, p in winner_chance.items())[:TURNING_ROUNDS]}
    out = []
    for r in mine:
        p = chance.get((game, r.round, team))
        out.append(
            HistoryRound(
                number=r.round,
                winner=RoundWinner.team if r.won else RoundWinner.opponent,
                chance_before=None if p is None else round(100 * p, 1),
                turning=r.round in turning,
            )
        )
    return out
