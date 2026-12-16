from val_scout.ingest.rows import unit_view


def test_a_view_is_stored_as_a_unit_vector() -> None:
    assert unit_view({"x": 3.0, "y": 4.0, "z": 0.0}) == {"vx": 0.6, "vy": 0.8, "vz": 0.0}


def test_a_missing_or_zero_length_view_is_null() -> None:
    nothing = {"vx": None, "vy": None, "vz": None}
    assert unit_view(None) == nothing
    assert unit_view({"x": 0.0, "y": 0.1, "z": 0.0}) == nothing
