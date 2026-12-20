from datetime import UTC, datetime, timedelta

from val_scout.evaluate.site_holdout import Row, holdout

START = datetime(2025, 1, 1, tzinfo=UTC)


# Lotus has three sites. In every cell the league plants East 6 of 10 rounds. Team T always plants
# West when its attackers stand East at 20 s: the earlier event teaches that, the later one repeats
# it. Team U plants East whatever it does.
def rows() -> list[Row]:
    out = []
    for i in range(12):
        event = "early" if i < 6 else "late"
        at = START + timedelta(days=i * (1 if i < 6 else 30))
        for rnd in range(4):
            out.append(
                Row(f"gt{i}", f"st{i}", event, at, "T", "lotus", 20, "East site", "West site")
            )
            out.append(
                Row(f"gu{i}", f"su{i}", event, at, "U", "lotus", 20, "East site", "East site")
            )
            out.append(
                Row(f"go{i}", f"so{i}", event, at, "O", "lotus", 20, "East site", "East site")
            )
            if rnd < 3:
                out.append(
                    Row(f"go{i}", f"so{i}", event, at, "O", "lotus", 20, "East site", "East site")
                )
    return out


def test_a_team_that_repeats_a_cell_beats_the_league_read() -> None:
    served, plain, _ = holdout(rows(), prior=5, least=4)
    assert served.value is not None
    assert served.value > 0
    assert served.hit is not None
    assert served.league is not None
    assert served.hit.count > served.league.count
    assert plain.value is not None


def test_the_first_event_has_no_earlier_games_to_forecast_from() -> None:
    early = [r for r in rows() if r.event == "early"]
    served, _, _ = holdout(early, prior=5, least=4)
    assert served.hit is not None
    assert served.hit.total == 0
    assert served.value is None


def test_the_league_read_is_scored_against_the_league_split_over_the_map() -> None:
    _, _, league = holdout(rows(), prior=5, least=4)
    assert league.value is not None
