from collections import Counter
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Mapping

CELL = 600  # cm: the side of a cell a spot is counted in for the review and its tests
LINE_ROUNDS = 6  # a line: all three, from games before the series
LINE_SERIES = 3
LINE_SHARE = 0.25
GAMES_BEHIND_LINE = 3
LEAGUE_GAMES = 20  # other teams' earlier games on the map and side behind the league guess
GATE_TOP = 0.5  # one series with more than this share of a spot's rounds is a concentration
GATE_REST_ROUNDS = 4  # left after dropping the spot's largest series: rounds, then series
GATE_REST_SERIES = 2
CARD_SHARE = 0.15  # a card is a spot in this share of the side's older rounds
CARD_HOLD = 0.5  # holds when the newer rate is at least this share of the older rate
CARD_OLD_ROUNDS = 30
CARD_NEW_ROUNDS = 15
CARD_GAMES = 3


def is_line(rounds: int, series: int, share: float) -> bool:
    return rounds >= LINE_ROUNDS and series >= LINE_SERIES and share >= LINE_SHARE


def passes_gate(by_series: Mapping[str, int]) -> bool:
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
