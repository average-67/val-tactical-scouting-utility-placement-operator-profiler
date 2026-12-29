from val_scout.ingest.players import join_players, same_players


def seat(game: str, team: str, player: str, name: str) -> dict[str, str]:
    return {
        "game_id": game,
        "team_id": team,
        "team_name": team,
        "player_id": player,
        "player_name": name,
    }


def test_a_named_account_is_the_player_who_used_it() -> None:
    rosters = [
        seat("g1", "G2 Esports", "9", "Player 1"),
        seat("g2", "G2 Esports", "5", "BABYBAY"),
        seat("g1", "Other", "8", "Player 1"),
    ]
    tables = {
        "rosters": rosters,
        "kills": [{"killer_id": "9", "victim_id": "8"}],
        "players": [{"player_id": "5"}, {"player_id": "9"}],
    }
    alias = same_players(rosters)
    join_players(tables, alias)
    assert alias == {"9": "5"}
    assert [r["player_name"] for r in rosters] == ["BABYBAY", "BABYBAY", "Stand-in"]
    assert tables["kills"] == [{"killer_id": "5", "victim_id": "8"}]
    assert tables["players"] == [{"player_id": "5"}]


def test_two_ids_with_one_handle_in_one_team_are_one_player() -> None:
    joined = [seat("g1", "T", "1", "nicky1"), seat("g2", "T", "2", "Nicky")]
    assert same_players(joined) == {"2": "1"}
    together = [seat("g1", "T", "1", "nicky1"), seat("g1", "T", "2", "nicky")]
    assert not same_players(together)
    apart = [seat("g1", "T", "1", "sarah"), seat("g2", "U", "2", "sarah")]
    assert not same_players(apart)
