from collections import defaultdict
from datetime import UTC, datetime, timedelta

from val_scout.services.ledger import Ledger, Played

SPOT = ("trapwire", 5, 5)


def _played(n: int, day: int, event: str) -> Played:
    at = datetime(2025, 1, 1, tzinfo=UTC) + timedelta(days=day)
    return Played(f"g{n}", f"s{n}", event, at, 12, {SPOT: 3})


# Event A runs from day 1 to day 20; event B starts on day 10, inside it. A map of A played on
# day 20 is after B's start, so it is not history for B.
def _ledger() -> Ledger:
    games = [
        _played(1, 1, "A"),
        _played(2, 2, "A"),
        _played(3, 3, "A"),
        _played(5, 20, "A"),
        _played(4, 10, "B"),
    ]
    ledger = Ledger.__new__(Ledger)
    ledger.by = defaultdict(list, {("T", "lotus", "attacker"): sorted(games, key=lambda p: p.at)})
    ledger.starts = {key: [p.at for p in played] for key, played in ledger.by.items()}
    ledger.event_start = {"A": games[0].at, "B": games[4].at}
    return ledger


def test_an_overlapping_events_later_maps_are_not_history_for_a_concentration() -> None:
    assert list(_ledger().concentrations()) == [("T", True, 9, True)]
