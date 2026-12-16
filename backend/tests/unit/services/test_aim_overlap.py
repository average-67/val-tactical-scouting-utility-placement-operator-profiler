from datetime import UTC, datetime, timedelta

from val_scout.services.aim import Cast, _spot_trials

X = (1.0, 0.0, 0.0)


def _day(n: int) -> datetime:
    return datetime(2025, 1, 1, tzinfo=UTC) + timedelta(days=n)


def _cast(event_day: int, played_day: int, event: str, series: str) -> Cast:
    return Cast(_day(event_day), _day(played_day), event, series, X)


# Event A starts on day 1 and runs on; event B starts on day 10, inside it. A's casts played on or
# after day 10 are not history for B, and another team's cast from them is not the league's.
def test_casts_of_an_overlapping_event_played_after_the_next_start_are_not_history() -> None:
    found = [_cast(1, d, "A", f"s{d}") for d in (1, 2, 3, 20)]
    found += [_cast(10, 10, "B", f"b{i}") for i in range(3)]
    league = [(_day(d), f"x{d % 4}", X) for d in range(9)] * 2
    league = sorted(league, key=lambda c: c[0])
    starts = [c[0] for c in league]
    assert list(_spot_trials("T", found, league, starts)) == []  # 3 earlier casts, not 4
    found.insert(3, _cast(1, 5, "A", "s5"))
    assert len(list(_spot_trials("T", sorted(found, key=lambda c: c.at), league, starts))) == 1
