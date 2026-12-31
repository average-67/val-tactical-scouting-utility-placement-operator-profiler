GRID = 20


def inside(u: float, v: float) -> bool:
    return 0 <= u <= 1 and 0 <= v <= 1


def cell_at(u: float, v: float, grid: int = GRID) -> int:
    return min(int(v * grid), grid - 1) * grid + min(int(u * grid), grid - 1)


def centre(cell: int) -> tuple[float, float]:
    row, column = divmod(cell, GRID)
    return (column + 0.5) / GRID, (row + 0.5) / GRID
