from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.rules import (
    REGULATION_ROUNDS,
    ROUND_CELL_MIN,
    ROUND_SHRINK,
    ROUND_SIDE_MIN,
    TURNING_ROUNDS,
)
from val_scout.dao.reads.games import series_games
from val_scout.dao.reads.rounds import round_facts, round_results
from val_scout.dao.store import kept
from val_scout.schemas.enums import RoundEnd, RoundWinner
from val_scout.schemas.matches.history import HistoryRound

if TYPE_CHECKING:
    from collections.abc import Iterator

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store

MATCH_POINT = 12
EVEN = 0.5
ENDED = {
    "elimination": RoundEnd.elimination,
    "explosion": RoundEnd.spike,
    "defuse": RoundEnd.defuse,
    "time": RoundEnd.time,
}

type Key = tuple[int, int, str]
type Tally = list[int]


class Unit(NamedTuple):
    key: Key
    side: str
    cell: tuple[str, str, str, str]
    won: bool


def _state(won: int, lost: int, number: int) -> str:
    if max(won, lost) >= MATCH_POINT and number <= REGULATION_ROUNDS:
        return "mp"
    return "ahead" if won > lost else "behind" if won < lost else "level"


def _units(store: Store, g: Game) -> Iterator[Unit]:
    facts = round_facts(store)
    for team in g.teams:
        theirs = facts.get((g.game, g.opponent(team)), {})
        won = lost = 0
        for number, r in facts.get((g.game, team), {}).items():
            other = theirs.get(number)
            if r.buy and other and other.buy:
                cell = (r.side, r.buy, other.buy, _state(won, lost, number))
                yield Unit((g.game, number, team), r.side, cell, r.won)
            won, lost = won + r.won, lost + (not r.won)


class Called(NamedTuple):
    series: int
    key: Key
    won: bool
    p: float
    side: float


@kept
def called(store: Store) -> list[Called]:
    days: dict[str, list[tuple[int, Unit]]] = defaultdict(list)
    for series, played in series_games(store).items():
        for g in played:
            days[played[0].day] += ((series, u) for u in _units(store, g))
    league: dict[tuple[str, ...], Tally] = defaultdict(lambda: [0, 0])
    sides: dict[str, Tally] = defaultdict(lambda: [0, 0])
    out: list[Called] = []
    for _, units in sorted(days.items()):
        for series, u in units:
            (cell_won, cell_n), (side_won, side_n) = league[u.cell], sides[u.side]
            if cell_n >= ROUND_CELL_MIN and side_n >= ROUND_SIDE_MIN:
                prior = ROUND_SHRINK * side_won / side_n
                p = (cell_won + prior) / (cell_n + ROUND_SHRINK)
                out.append(Called(series, u.key, u.won, p, side_won / side_n))
        for _, u in units:
            for tally in (league[u.cell], sides[u.side]):
                tally[0] += u.won
                tally[1] += 1
    return out


@kept
def chances(store: Store) -> dict[Key, float]:
    return {c.key: c.p for c in called(store)}


def _percent(p: float | None) -> float | None:
    return None if p is None else round(100 * p, 1)


def strip(store: Store, g: Game, team: str) -> list[HistoryRound]:
    mine, chance = round_results(store).get((g.game, team), []), chances(store)
    called = {
        r.round: chance.get((g.game, r.round, team if r.won else g.opponent(team))) for r in mine
    }
    against = sorted((p, number) for number, p in called.items() if p is not None and p < EVEN)
    turning = {number: p for p, number in against[:TURNING_ROUNDS]}
    return [
        HistoryRound(
            number=r.round,
            side=r.side,
            winner=RoundWinner.team if r.won else RoundWinner.opponent,
            ended=ENDED.get(r.win_type or ""),
            chance_before=_percent(chance.get((g.game, r.round, team))),
            winner_chance_before=_percent(turning.get(r.round)),
            turning=r.round in turning,
        )
        for r in mine
    ]
