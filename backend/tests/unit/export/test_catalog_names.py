from val_scout.export.catalog_rows import shown_names


def test_a_numbered_name_alone_drops_its_number() -> None:
    assert shown_names([("loud", "LOUD (1)", "VCT Americas")]) == {"loud": "LOUD"}


def test_sister_teams_take_their_league() -> None:
    found = [("mibr-1", "MIBR (1)", "VCT Americas"), ("mibr-2", "MIBR (2)", "Game Changers BR")]
    assert shown_names(found) == {
        "mibr-1": "MIBR · VCT Americas",
        "mibr-2": "MIBR · Game Changers BR",
    }


def test_a_league_that_does_not_tell_them_apart_keeps_the_grid_names() -> None:
    found = [("a-1", "A (1)", "Cup"), ("a-2", "A (2)", "Cup"), ("b", "B", "Cup")]
    assert shown_names(found) == {"a-1": "A (1)", "a-2": "A (2)", "b": "B"}
