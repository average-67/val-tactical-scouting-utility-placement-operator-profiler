from val_scout.export.catalog_rows import home_league


def test_a_team_takes_its_latest_home_league_over_an_international_event() -> None:
    events = ["VALORANT Masters - Masters Toronto", "VCT EMEA - Stage 2 2025", "VCT EMEA - Kickoff"]
    assert home_league(events) == "VCT EMEA"


def test_a_team_with_only_international_events_keeps_the_latest() -> None:
    assert home_league(["VALORANT Masters - Masters Toronto"]) == "VALORANT Masters"
