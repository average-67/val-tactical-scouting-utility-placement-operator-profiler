from collections import Counter
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Mapping

CELL = 600
LINE_ROUNDS = 6
LINE_SERIES = 3
LINE_SHARE = 0.25
GAMES_BEHIND_LINE = 3
LEAGUE_GAMES = 20
GATE_TOP = 0.5
GATE_REST_ROUNDS = 4
GATE_REST_SERIES = 2
CARD_SHARE = 0.15
CARD_HOLD = 0.5
CARD_OLD_ROUNDS = 30
CARD_NEW_ROUNDS = 15
CARD_GAMES = 3


def is_line(rounds: int, series: int, share: float) -> bool:
    return rounds >= LINE_ROUNDS and series >= LINE_SERIES and share >= LINE_SHARE


def passes_gate(by_series: Mapping[int, int]) -> bool:
    total = sum(by_series.values())
    if not total:
        return False
    top = Counter(by_series).most_common(1)[0][1]
    return (
        top / total <= GATE_TOP
        and total - top >= GATE_REST_ROUNDS
        and (len(by_series) - 1 >= GATE_REST_SERIES)
    )


def holds(older_rate: float, newer_rate: float) -> bool:
    return newer_rate >= CARD_HOLD * older_rate
