from val_scout.ingest.overlap import OverlapCheck


def game(**changes: object) -> dict:
    base = {
        "series_id": "s",
        "game_id": "g1",
        "map": "lotus",
        "patch": "12.0",
        "winner_team_id": "A",
        "team1_id": "A",
        "team2_id": "B",
        "team1_side": "attacker",
        "team2_side": "defender",
        "team1_score": 13,
        "team2_score": 5,
        "event": "Cup",
        "stage": None,
    }
    return {**base, **changes}


def test_matching_series_count_every_field() -> None:
    check = OverlapCheck()
    check.add("s", {"games": [game(), game(game_id="g2")]})
    counts = check.compare({"games": [game(patch="11.9")], "rounds": [], "comps": [], "vetoes": []})
    assert counts["overlap:series"] == 1
    assert counts["overlap:maps"] == 2
    assert counts["overlap:maps_found"] == 1
    assert counts["overlap:map_map"] == 1
    assert counts["overlap:map_patch"] == 0
    assert counts["overlap:map_all_fields"] == 0


def test_rounds_comps_and_vetoes_compare_by_key() -> None:
    check = OverlapCheck()
    round_a = {"game_id": "g1", "round": 1, "team_id": "A", "side": "attacker", "won": True}
    check.add(
        "s",
        {
            "games": [game()],
            "rounds": [{**round_a, "win_type": "bombExploded"}],
            "comps": [{"game_id": "g1", "team_id": "A", "comp": "jett omen"}],
            "vetoes": [
                {"series_id": "s", "seq": 1, "team_id": "A", "action": "ban", "map": "bind"}
            ],
        },
    )
    grid = {
        "games": [game()],
        "rounds": [{**round_a, "win_type": None}],
        "comps": [{"game_id": "g1", "team_id": "A", "comp": "jett omen"}],
        "vetoes": [{"series_id": "s", "seq": 1, "team_id": "A", "action": "ban", "map": "bind"}],
    }
    counts = check.compare(grid)
    assert counts["overlap:map_all_fields"] == 1
    assert counts["overlap:rounds_found"] == 1
    assert counts["overlap:round_side_and_winner"] == 1
    assert counts["overlap:round_win_type"] == 0
    assert counts["overlap:comps_same"] == 1
    assert counts["overlap:veto_series_same"] == 1
