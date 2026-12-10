# Hand-made from published spawn and plant counts, not Riot materials. The data has no site names,
# so names follow their position on the drawn map. Cells use the outline's GRID x GRID frame;
# higher rows are further up. Callouts never share or touch a cell: a spawn label on a site is
# placed 2 to 3 cells outward on its own side.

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


def callouts(map_name: str) -> list[tuple[str, int]]:
    found = [*SPAWNS.get(map_name, ()), *PLACES.get(map_name, [])]
    return [(name, row * GRID + col) for name, row, col in found]
