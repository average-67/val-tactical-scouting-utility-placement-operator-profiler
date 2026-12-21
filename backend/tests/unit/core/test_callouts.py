from val_scout.core.callouts import NEAR, callouts, near, nearest_site, sites
from val_scout.core.floor import GRID
from val_scout.core.minimaps import MINIMAPS, cell_of


def test_every_map_has_15_or_more_unique_names_inside_the_frame() -> None:
    assert set(MINIMAPS) == {m for m in MINIMAPS if callouts(m)}
    for m in MINIMAPS:
        found = callouts(m)
        names = [n for n, *_ in found]
        assert len(found) >= 15
        others = [n for n in names if n not in sites(m)]  # a wide site has two points
        assert len(set(others)) == len(others)
        assert len(set(sites(m))) == len(sites(m))
        assert all(0 <= u <= 1 and 0 <= v <= 1 for _, _, u, v in found)
        assert {"Attacker spawn", "Defender spawn"} <= set(names)
        assert len(sites(m)) >= 2


def test_a_map_without_names_has_none() -> None:
    assert callouts("nope") == []
    assert near("nope", 0) is None
    assert nearest_site("nope", 0) is None


# Ascent's A Site is at world (6154, -6626); a point 100 cm from it is that place
def test_a_known_point_takes_the_callout_and_a_far_point_the_area() -> None:
    assert near("ascent", cell_of("ascent", 6154, -6526)) == "A Site"
    assert near("ascent", cell_of("ascent", 6154, -6626)) == "A Site"
    far = 0  # top-left corner of the frame, further than NEAR cells from every callout
    u, v = (0.5) / GRID, (0.5) / GRID
    assert all(
        ((cu - u) ** 2 + (cv - v) ** 2) ** 0.5 * GRID > NEAR for _, _, cu, cv in callouts("ascent")
    )
    assert near("ascent", far) in {"A area", "B area", "Mid", "Attacker side", "Defender side"}
    assert nearest_site("ascent", cell_of("ascent", -2344, -7549)) == "B Site"
