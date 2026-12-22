from datetime import UTC, datetime

from val_scout.ingest.teams import joined_aliases, liquipedia_names, rename

NAMES = {"Alpha (2)": "Alpha GC", "Bravo Old": "Bravo"}


def game(gid: str, day: int, one: tuple[str, str], two: tuple[str, str]) -> dict:
    return {
        "game_id": gid,
        "started_at": datetime(2026, 1, day, tzinfo=UTC),
        "team1_id": one[0],
        "team1_name": one[1],
        "team2_id": two[0],
        "team2_name": two[1],
        "winner_team_id": two[0],
    }


def tables() -> dict[str, list[dict]]:
    return {
        "games": [
            game("g1", 1, ("1", "Alpha"), ("2", "Alpha (2)")),
            game("g2", 2, ("3", "Bravo Old"), ("5", "Charlie")),
            game("g3", 3, ("4", "Bravo"), ("5", "Charlie")),
        ],
        "kills": [{"killer_team": "4", "victim_team": "5"}],
        "rounds": [],
    }


def test_teams_take_their_liquipedia_names() -> None:
    t = tables()
    rename(t, NAMES)
    assert [(g["team1_name"], g["team2_name"]) for g in t["games"]] == [
        ("Alpha", "Alpha GC"),
        ("Bravo", "Charlie"),
        ("Bravo", "Charlie"),
    ]


def test_ids_that_end_with_one_name_are_one_team() -> None:
    t = tables()
    rename(t, NAMES)
    assert [(g["team1_id"], g["team2_id"], g["winner_team_id"]) for g in t["games"]] == [
        ("1", "2", "2"),
        ("3", "5", "5"),
        ("3", "5", "5"),
    ]
    assert t["kills"] == [{"killer_team": "3", "victim_team": "5"}]


def test_every_name_maps_to_a_name() -> None:
    names = liquipedia_names()
    assert names
    assert all(k.strip() and v.strip() and v == v.strip() for k, v in names.items())


def test_a_second_source_joins_the_starter_teams_and_never_moves_them() -> None:
    starter = [game("g1", 1, ("5", "Bravo"), ("6", "Charlie"))]
    other = [
        game("o1", 2, ("1", "Bravo Old"), ("9", "Delta")),
        game("o2", 3, ("7", "Bravo"), ("9", "Delta")),
    ]
    alias = joined_aliases(starter, other, NAMES)
    assert alias == {"1": "5", "7": "5"}


def test_every_team_column_of_the_event_tables_is_joined() -> None:
    t = tables()
    t["damage_events"] = [{"attacker_team": "4", "victim_team": "5"}]
    t["orb_captures"] = [{"team_id": "4"}]
    t["game_team"] = [{"team_id": "5", "opp_id": "4", "opp_name": "Bravo Old"}]
    rename(t, NAMES)
    assert t["damage_events"] == [{"attacker_team": "3", "victim_team": "5"}]
    assert t["orb_captures"] == [{"team_id": "3"}]
    assert t["game_team"] == [{"team_id": "5", "opp_id": "3", "opp_name": "Bravo"}]
