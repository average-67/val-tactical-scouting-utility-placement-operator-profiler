# What the hosted app database may hold (docs/decisions.md, "Data rules"): the licence forbids the
# GRID files and the original event data, not results and statistics. The writer and the leak scan
# share these values.

GRID_CM = 500  # hosted map cells: every published coordinate is the centre of a 500 cm cell
GRID = 20  # map layer cells per side of the outline box: 560 cm or more on every map
FORBIDDEN_COLUMNS = frozenset({"game_id", "series_id", "player_id", "team_id"})


def snap(v: float) -> int:
    return int(v // GRID_CM * GRID_CM + GRID_CM // 2)
