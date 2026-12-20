from val_scout.export.map_jobs import _units


def test_a_map_without_a_minimap_gets_no_map_job() -> None:
    groups = {"c9": [("2026", ["ascent", "plummet"])]}
    assert dict(_units(groups, {("c9", "2026", "ascent"): 3})) == {("ascent", "2026"): 3}
