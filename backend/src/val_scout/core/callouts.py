# Hand-made from published spawn and plant counts, not Riot materials. The data has no site names,
# so names follow their position on the minimap image. Cells use the layer frame (GRID x GRID on
# the catalog minimap): row 0 is the top. Callouts never share or touch a cell: a spawn label on
# a site is placed 2 to 3 cells outward on its own side.

import math

from val_scout.core.floor import GRID

type Place = tuple[str, int, int]  # name, row, col

PLACES: dict[str, list[Place]] = {
    "abyss": [("North site", 2, 9), ("South site", 18, 7)],
    "ascent": [("North site", 2, 6), ("South site", 16, 6)],
    "bind": [("West site", 5, 5), ("East site", 7, 13)],
    "breeze": [("West site", 6, 2), ("East site", 9, 17)],
    "corrode": [("North site", 4, 7), ("South site", 14, 8)],
    "fracture": [("West site", 11, 2), ("East site", 10, 16)],
    "haven": [("North site", 3, 7), ("Middle site", 10, 7), ("South site", 16, 7)],
    "icebox": [("North site", 4, 10), ("South site", 16, 13)],
    "lotus": [("West site", 9, 1), ("Middle site", 8, 9), ("East site", 7, 16)],
    "pearl": [("West site", 7, 3), ("East site", 7, 16)],
    "split": [("North site", 2, 5), ("South site", 17, 6)],
    "summit": [("West site", 8, 2), ("East site", 8, 17)],
    "sunset": [("West site", 8, 2), ("East site", 6, 15)],
}
SPAWNS: dict[str, tuple[Place, Place]] = {
    "abyss": (("Attacker spawn", 8, 16), ("Defender spawn", 11, 7)),
    "ascent": (("Attacker spawn", 13, 11), ("Defender spawn", 11, 6)),
    "bind": (("Attacker spawn", 14, 12), ("Defender spawn", 7, 9)),
    "breeze": (("Attacker spawn", 13, 10), ("Defender spawn", 6, 8)),
    "corrode": (("Attacker spawn", 8, 14), ("Defender spawn", 10, 8)),
    "fracture": (("Attacker spawn", 16, 9), ("Defender spawn", 10, 5)),
    "haven": (("Attacker spawn", 10, 15), ("Defender spawn", 10, 5)),
    "icebox": (("Attacker spawn", 12, 6), ("Defender spawn", 12, 15)),
    "lotus": (("Attacker spawn", 14, 11), ("Defender spawn", 6, 8)),
    "pearl": (("Attacker spawn", 16, 9), ("Defender spawn", 7, 11)),
    "split": (("Attacker spawn", 7, 13), ("Defender spawn", 10, 7)),
    "summit": (("Attacker spawn", 14, 13), ("Defender spawn", 8, 11)),
    "sunset": (("Attacker spawn", 13, 12), ("Defender spawn", 7, 6)),
}


def callouts(map_name: str) -> list[tuple[str, int]]:
    found = [*SPAWNS.get(map_name, ()), *PLACES.get(map_name, [])]
    return [(name, row * GRID + col) for name, row, col in found]


NEAR = 3.0  # cells: a spot further than this from every callout of its map has no place name


# the nearest callout's name within NEAR cells (ties by name); shortcut: straight-line distance on
# the grid, no walls, so a spot behind a wall may take the neighbour's name
def near(map_name: str, cell: int) -> str | None:
    row, col = divmod(cell, GRID)
    found = sorted(
        (math.hypot(row - c // GRID, col - c % GRID), name) for name, c in callouts(map_name)
    )
    return found[0][1] if found and found[0][0] <= NEAR else None


# the nearest callout at any distance (ties by name); None: a map without callouts
def nearest(map_name: str, cell: int) -> str | None:
    row, col = divmod(cell, GRID)
    found = sorted(
        (math.hypot(row - c // GRID, col - c % GRID), name) for name, c in callouts(map_name)
    )
    return found[0][1] if found else None


def sites(map_name: str) -> list[str]:
    return [name for name, _, _ in PLACES.get(map_name, [])]


# the site a position is nearest to, at any distance (ties by name); None: a map without sites
def nearest_site(map_name: str, cell: int) -> str | None:
    row, col = divmod(cell, GRID)
    found = sorted((math.hypot(row - r, col - c), name) for name, r, c in PLACES.get(map_name, []))
    return found[0][1] if found else None
