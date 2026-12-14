# Privacy floor (docs/decisions.md, section 2): the writer drops violations, the leak scan fails on
# any left behind. Both share these values.

from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Callable

MIN_GAMES = 2  # a group, rate, unit (team x map x event), player in it or median over one map
MIN_CELL = 8  # a map cell with fewer samples can point at one game
GRID_CM = 500  # hosted map cells: every published coordinate is the centre of a 500 cm cell
GRID = 20  # map layer cells per side of the minimap image: 560 cm or more on every map
FORBIDDEN_COLUMNS = frozenset(
    {"game_id", "series_id", "date", "started_at", "player_id", "team_id"}
)


def keep_group(games: int) -> bool:
    return games >= MIN_GAMES


def keep_cell(n: int) -> bool:
    return n >= MIN_CELL


# the parts of a total that stay published: the smallest goes when the total minus all the parts
# would be one game (subtraction gives that game); `order` breaks a tie between equal sizes
def without_remainder[K](
    sizes: dict[K, int], whole: int, order: Callable[[K], Any] = lambda k: k
) -> dict[K, int]:
    kept = dict(sizes)
    if one_game(whole - sum(kept.values())) and kept:
        del kept[min(kept, key=lambda k: (kept[k], order(k)))]
    return kept


# a count over one game: under the floor, yet not empty; any published Rate with this n is hidden
def one_game(n: int) -> bool:
    return (
        0 < n < MIN_GAMES
    )  # `n > 0 and not keep_group(n)` in one comparison: this runs millions of times


# a Rate as dumped: its count, sample and unit
def is_rate(d: dict) -> bool:
    return "x" in d and "n" in d and "unit" in d  # three lookups: no set built per call


def snap(v: float) -> int:
    return int(v // GRID_CM * GRID_CM + GRID_CM // 2)
