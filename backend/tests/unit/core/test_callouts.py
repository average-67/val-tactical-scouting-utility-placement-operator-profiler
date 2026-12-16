from val_scout.core.callouts import NEAR, PLACES, SPAWNS, callouts, near
from val_scout.core.floor import GRID


def test_every_named_map_has_two_spawns_and_unique_names_inside_the_frame() -> None:
    assert set(PLACES) == set(SPAWNS)
    for m in SPAWNS:
        found = callouts(m)
        names = [n for n, _ in found]
        assert names[:2] == ["Attacker spawn", "Defender spawn"]
        assert len(set(names)) == len(names)
        assert all(0 <= c < GRID * GRID for _, c in found)


def test_a_map_we_have_not_named_has_no_callouts() -> None:
    assert callouts("nope") == []
    assert callouts("ascent")[2] == ("North site", 2 * GRID + 6)


# the names are read on a canvas: no two of a map in one cell or in neighbouring cells
def test_no_two_callouts_of_a_map_share_or_touch_a_cell() -> None:
    for m in SPAWNS:
        cells = [divmod(c, GRID) for _, c in callouts(m)]
        for i, (r, c) in enumerate(cells):
            for r2, c2 in cells[i + 1 :]:
                assert max(abs(r - r2), abs(c - c2)) >= 2, m


# a spot takes the name of the nearest callout of its map, null when none is within NEAR cells
def test_a_spot_is_named_by_the_nearest_callout_within_reach() -> None:
    north = 2 * GRID + 6  # Ascent's North site
    assert near("ascent", north) == "North site"
    assert near("ascent", north + 2) == "North site"
    assert near("ascent", 13 * GRID + 11 + 1) == "Attacker spawn"
    assert near("ascent", 8 * GRID + 0) is None  # far from every callout
    assert near("nope", north) is None
    assert NEAR >= 2  # the callouts are 2+ cells apart, so one cell is never between two names
