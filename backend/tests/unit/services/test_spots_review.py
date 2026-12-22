from datetime import UTC, datetime

from val_scout.services.ledger import GameInfo
from val_scout.services.spots.review import annotate
from val_scout.services.spots.shares import AgentRounds, TeamRounds

TEAM = "t"


def _info(events: dict[str, int]) -> GameInfo:
    start = {f"e{n}": datetime(2025, 1, n, tzinfo=UTC) for n in set(events.values())}
    return GameInfo(
        {g: f"s{g}" for g in events},
        {g: f"e{n}" for g, n in events.items()},
        start,
        {},
        {},
        {g: start[f"e{n}"] for g, n in events.items()},
    )


def _played(rounds: dict[str, int]) -> TeamRounds:
    found = AgentRounds()
    for game, n in rounds.items():
        for r in range(n):
            found.add((game, r, TEAM))
    return TeamRounds(found, TEAM, own=True)


def _hits(rounds: dict[str, int]) -> list[tuple[str, int, str]]:
    return [(g, r, TEAM) for g, n in rounds.items() for r in range(n)]


def test_a_spot_one_series_carries_is_flagged() -> None:
    games = {"a": 1, "b": 1, "c": 1}
    played = _played(dict.fromkeys(games, 10))
    spread, _ = annotate(_hits({"a": 3, "b": 3, "c": 2}), played, _info(games))
    lopsided, _ = annotate(_hits({"a": 5, "b": 2, "c": 2}), played, _info(games))
    assert spread is not None
    assert lopsided is not None
    assert (spread.warn, lopsided.warn) == (False, True)
    assert (lopsided.top.count, lopsided.top.total) == (5, 9)


def test_a_spot_with_few_rounds_or_series_has_no_concentration() -> None:
    games = {"a": 1, "b": 1, "c": 1}
    played = _played(dict.fromkeys(games, 10))
    assert annotate(_hits({"a": 3, "b": 2}), played, _info(games))[0] is None
    assert annotate(_hits({"a": 4, "b": 4}), played, _info({"a": 1, "b": 1}))[0] is None


def test_a_spot_is_checked_against_the_newest_event() -> None:
    events = {"a": 1, "b": 1, "c": 1, "d": 2, "e": 2}
    played = _played({"a": 10, "b": 10, "c": 10, "d": 10, "e": 10})
    kept = annotate(_hits({"a": 4, "b": 4, "c": 4, "d": 5, "e": 5}), played, _info(events))[1]
    gone = annotate(_hits({"a": 4, "b": 4, "c": 4, "d": 1, "e": 0}), played, _info(events))[1]
    assert kept is not None
    assert gone is not None
    assert (kept.older.count, kept.older.total, kept.newer.count, kept.newer.total) == (
        12,
        30,
        10,
        20,
    )
    assert (kept.holds, gone.holds) == (True, False)


def test_a_window_with_one_event_has_no_check() -> None:
    events = {"a": 1, "b": 1, "c": 1}
    played = _played(dict.fromkeys(events, 20))
    assert annotate(_hits({"a": 4, "b": 4, "c": 4}), played, _info(events))[1] is None


# event 2 starts inside event 1: event 1's last map is history for neither side of the check
def test_an_overlapping_events_later_map_is_not_older() -> None:
    events = {"a": 1, "b": 1, "c": 1, "late": 1, "d": 2, "e": 2}
    info = _info(events)
    info.at["late"] = datetime(2025, 1, 20, tzinfo=UTC)
    played = _played(dict.fromkeys(events, 10))
    check = annotate(_hits({"a": 4, "b": 4, "c": 4, "late": 9, "d": 5, "e": 5}), played, info)[1]
    assert check is not None
    assert (check.older.count, check.older.total) == (12, 30)
    assert (check.newer.count, check.newer.total) == (10, 20)
