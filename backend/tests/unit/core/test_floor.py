from val_scout.core.floor import FORBIDDEN_COLUMNS, GRID, GRID_CM


def test_what_the_hosted_app_holds() -> None:
    assert (GRID, GRID_CM) == (20, 500)
    assert {"game_id", "series_id", "player_id", "team_id"} == FORBIDDEN_COLUMNS
