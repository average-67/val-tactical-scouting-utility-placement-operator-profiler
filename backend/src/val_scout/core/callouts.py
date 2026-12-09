# Our own plain names for a few places on each map, as cells of the GRID x GRID frame of the
# outline box (row * GRID + col, row along y, so a higher row is further up as the outline is
# drawn). Hand-made from the counted spawns and plant sites of the published games: no name or
# position is taken from Riot's materials, and the data has no site names, so sites are named by
# where they lie on the drawn map. No two callouts of a map share or touch a cell: where a spawn
# lay on a site, its name sits 2 to 3 cells further out on its own side. A map not listed has none.

from val_scout.core.floor import GRID

type Place = tuple[str, int, int]  # name, row, col

PLACES: dict[str, list[Place]] = {
    "abyss": [("West site", 7, 2), ("East site", 9, 17)],
    "ascent": [("West site", 6, 2), ("East site", 6, 17)],
    "bind": [("North site", 13, 12), ("South site", 4, 14)],
    "breeze": [("North site", 17, 10), ("South site", 2, 13)],
    "corrode": [("West site", 8, 4), ("East site", 7, 16)],
    "fracture": [("North site", 17, 9), ("South site", 2, 8)],
    "haven": [("West site", 7, 2), ("Middle site", 7, 9), ("East site", 7, 17)],
    "icebox": [("North site", 13, 15), ("South site", 10, 18)],
    "lotus": [("North site", 17, 13), ("Middle site", 9, 12), ("South site", 1, 11)],
    "pearl": [("North site", 16, 12), ("South site", 3, 12)],
    "split": [("West site", 5, 2), ("East site", 4, 17)],
    "summit": [("North site", 17, 17), ("South site", 3, 17)],
    "sunset": [("North site", 15, 13), ("South site", 2, 11)],
}
SPAWNS: dict[str, tuple[Place, Place]] = {
    "abyss": (("Attacker spawn", 16, 11), ("Defender spawn", 7, 8)),
    "ascent": (("Attacker spawn", 11, 6), ("Defender spawn", 6, 8)),
    "bind": (("Attacker spawn", 12, 5), ("Defender spawn", 8, 12)),
    "breeze": (("Attacker spawn", 10, 6), ("Defender spawn", 8, 13)),
    "corrode": (("Attacker spawn", 14, 11), ("Defender spawn", 8, 9)),
    "fracture": (("Attacker spawn", 9, 3), ("Defender spawn", 5, 9)),
    "haven": (("Attacker spawn", 15, 9), ("Defender spawn", 5, 9)),
    "icebox": (("Attacker spawn", 5, 16), ("Defender spawn", 15, 16)),
    "lotus": (("Attacker spawn", 11, 4), ("Defender spawn", 8, 14)),
    "pearl": (("Attacker spawn", 9, 3), ("Defender spawn", 11, 12)),
    "split": (("Attacker spawn", 13, 12), ("Defender spawn", 6, 9)),
    "summit": (("Attacker spawn", 13, 16), ("Defender spawn", 11, 17)),
    "sunset": (("Attacker spawn", 12, 6), ("Defender spawn", 6, 12)),
}


# (name, cell) of a map's callouts, spawns first, then sites; empty for a map with none
def callouts(map_name: str) -> list[tuple[str, int]]:
    found = [*SPAWNS.get(map_name, ()), *PLACES.get(map_name, [])]
    return [(name, row * GRID + col) for name, row, col in found]
