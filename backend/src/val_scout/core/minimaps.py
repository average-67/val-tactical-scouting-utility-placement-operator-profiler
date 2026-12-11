# Riot's VALORANT Public Content Catalog (release 13.11) gives each map's place on its minimap:
# u = y * x_mult + x_add and v = x * y_mult + y_add, both 0..1 from the image's top-left. The game's
# x runs up the image and y to the right; checked against the GRID positions of every map
# (spawns in the spawn rooms, plants on the sites). Only these numbers are kept, never the images.
from typing import NamedTuple

from val_scout.core.floor import GRID


class Minimap(NamedTuple):
    uuid: str
    name: str
    x_mult: float
    y_mult: float
    x_add: float
    y_add: float


MINIMAPS: dict[str, Minimap] = {
    "abyss": Minimap(
        "224B0A95-48B9-F703-1BD8-67ACA101A61F",
        "Abyss",
        8.099999831756577e-05,
        -8.099999831756577e-05,
        0.5,
        0.5,
    ),
    "ascent": Minimap(
        "7EAECC1B-4337-BBF6-6AB9-04B8F06B3319",
        "Ascent",
        7.000000186963007e-05,
        -7.000000186963007e-05,
        0.8138949871063232,
        0.5732420086860657,
    ),
    "bind": Minimap(
        "2C9D57EC-4431-9C5E-2939-8F9EF6DD5CBA",
        "Bind",
        5.900000178371556e-05,
        -5.900000178371556e-05,
        0.5769410133361816,
        0.9675660133361816,
    ),
    "breeze": Minimap(
        "2FB9A4FD-47B8-4E7D-A969-74B4046EBD53",
        "Breeze",
        7.000000186963007e-05,
        -7.000000186963007e-05,
        0.4651229977607727,
        0.8330780267715454,
    ),
    "corrode": Minimap(
        "1C18AB1F-420D-0D8B-71D0-77AD3C439115",
        "Corrode",
        7.000000186963007e-05,
        -7.000000186963007e-05,
        0.5261579751968384,
        0.5,
    ),
    "fracture": Minimap(
        "B529448B-4D60-346E-E89E-00A4C527A405",
        "Fracture",
        7.79999973019585e-05,
        -7.79999973019585e-05,
        0.5569519996643066,
        1.1558860540390015,
    ),
    "haven": Minimap(
        "2BEE0DC9-4FFE-519B-1CBD-7FBE763A6047",
        "Haven",
        7.500000356230885e-05,
        -7.500000356230885e-05,
        1.0934499502182007,
        0.6427279710769653,
    ),
    "icebox": Minimap(
        "E2AD5C54-4114-A870-9641-8EA21279579A",
        "Icebox",
        7.200000254670158e-05,
        -7.200000254670158e-05,
        0.4602139890193939,
        0.3046869933605194,
    ),
    "lotus": Minimap(
        "2FE4ED3A-450A-948B-6D6B-E89A78E680A9",
        "Lotus",
        7.200000254670158e-05,
        -7.200000254670158e-05,
        0.45478901267051697,
        0.9177520275115967,
    ),
    "pearl": Minimap(
        "FD267378-4D1D-484F-FF52-77821ED10DC2",
        "Pearl",
        7.79999973019585e-05,
        -7.79999973019585e-05,
        0.4804689884185791,
        0.9160159826278687,
    ),
    "split": Minimap(
        "D960549E-485C-E861-8D71-AA9D1AED12A2",
        "Split",
        7.79999973019585e-05,
        -7.79999973019585e-05,
        0.8421880006790161,
        0.6975780129432678,
    ),
    "summit": Minimap(
        "756DA597-416B-C0F2-F47B-AFBDF28670BC",
        "Summit",
        7.500000356230885e-05,
        -7.500000356230885e-05,
        0.04740099981427193,
        0.9788910150527954,
    ),
    "sunset": Minimap(
        "92584FBE-486A-B1B2-9FAA-39B0F486B498",
        "Sunset",
        7.79999973019585e-05,
        -7.79999973019585e-05,
        0.5,
        0.515625,
    ),
}


def frame_image(map_name: str) -> str:
    return f"val-catalog:{MINIMAPS[map_name].uuid}"


# A position off the image is a wrong map or a wrong unit: fail instead of clamping.
def uv(map_name: str, x: float, y: float) -> tuple[float, float]:
    m = MINIMAPS[map_name]
    u, v = y * m.x_mult + m.x_add, x * m.y_mult + m.y_add
    if not (0 <= u <= 1 and 0 <= v <= 1):
        msg = f"{map_name}: position ({x:.0f}, {y:.0f}) is off the minimap ({u:.3f}, {v:.3f})"
        raise ValueError(msg)
    return u, v


def cell_of(map_name: str, x: float, y: float, grid: int = GRID) -> int:
    u, v = uv(map_name, x, y)
    return min(int(v * grid), grid - 1) * grid + min(int(u * grid), grid - 1)
