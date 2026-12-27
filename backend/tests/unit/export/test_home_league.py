from val_scout.export.catalog_rows import home_league


def test_a_team_takes_its_latest_home_league_over_an_international_event() -> None:
    events = ["VALORANT Masters - Masters Toronto", "VCT EMEA - Stage 2 2025", "VCT EMEA - Kickoff"]
    assert home_league(events) == "VCT EMEA"


def test_a_team_with_only_international_events_keeps_the_latest() -> None:
    assert home_league(["VALORANT Masters - Masters Toronto"]) == "VALORANT Masters"


def test_a_qualifier_or_champions_is_no_home_league() -> None:
    events = [
        "Champions - Champions Paris",
        "Last Chance Qualifier EMEA - 2026",
        "Europe - Europe Qualifier Playoffs",
        "Challengers DACH - Stage 1 2026",
    ]
    assert home_league(events) == "Challengers DACH"
    assert home_league(events[:3]) == "Champions"
