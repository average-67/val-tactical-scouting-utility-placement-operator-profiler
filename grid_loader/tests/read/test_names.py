import pytest

from grid_loader.read.names import league_of, season_of, slug, tournament_name


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        (
            "VCT Americas - Stage 1 2026 (Playoffs: Round 1)",
            ("VCT Americas - Stage 1 2026", "Playoffs", "Round 1"),
        ),
        (
            "VCT Americas - Stage 1 2026 (Playoffs: Playoffs)",
            ("VCT Americas - Stage 1 2026", "Playoffs", None),
        ),
        (
            "VCT Americas - Stage 1 2026 (Group Stage: Group_Stage)",
            ("VCT Americas - Stage 1 2026", "Group Stage", None),
        ),
        ("SOOP Cup 2025", ("SOOP Cup 2025", None, None)),
    ],
)
def test_a_tournament_name_has_an_event_a_stage_and_a_group(
    text: str, expected: tuple[str, str | None, str | None]
) -> None:
    assert tournament_name(text) == expected


def test_league_and_season_come_from_the_event() -> None:
    assert league_of("VCT Americas - Stage 1 2026") == "VCT Americas"
    assert league_of("SOOP Cup 2025") == "SOOP Cup"
    assert season_of("VCT Americas - Stage 1 2026") == 2026
    assert season_of("VCT Americas - Stage 1") is None


def test_a_slug_has_only_plain_letters() -> None:
    assert slug("Movistar KOI (é)") == "movistar-koi-e"
    assert slug("팀") == ""
