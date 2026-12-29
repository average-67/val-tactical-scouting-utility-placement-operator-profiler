# The round chance walks forward by day: a round sees only the rounds of earlier days.

from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from val_scout.schemas.enums import RoundEnd, RoundWinner, Side
from val_scout.services import round_strip


def _game(game: str, day: int, a_won: tuple[bool, ...]) -> list[SimpleNamespace]:
    at = datetime(2025, 1, day, tzinfo=UTC)
    out = []
    for n, won in enumerate(a_won, 1):
        for team, side, w in (("a", "attacker", won), ("b", "defender", not won)):
            row = {"game_id": game, "round": n, "team_id": team, "side": side, "won": w}
            rest = {"buy": "full", "win_type": None, "series_id": f"s{day}", "started_at": at}
            out.append(SimpleNamespace(**row, **rest))
    return out


@pytest.fixture(autouse=True)
def small_floors(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(round_strip, "ROUND_CELL_MIN", 1)
    monkeypatch.setattr(round_strip, "ROUND_SIDE_MIN", 1)


def league() -> list[SimpleNamespace]:
    return _game("g1", 1, (True, True, False)) + _game("g2", 2, (True, True, False))


def test_the_first_day_has_no_chance_and_the_second_reads_the_first() -> None:
    found = round_strip.chances(league())
    assert not [k for k in found if k[0] == "g1"]
    # cell (attacker, full, full, level): 1 of 1 earlier; side attacker 2 of 3, shrunk by 10
    assert found["g2", 1, "a"] == pytest.approx((1 + 10 * 2 / 3) / 11)


def test_a_round_without_a_known_buy_has_no_chance() -> None:
    found = league()
    for r in found:
        if r.game_id == "g2" and r.round == 1:
            r.buy = None
    assert ("g2", 1, "a") not in round_strip.chances(found)


def test_the_strip_marks_the_round_called_least_likely_for_its_winner() -> None:
    found = league()
    strip = round_strip.strip(
        [r for r in found if r.game_id == "g2" and r.team_id == "a"],
        "g2",
        "a",
        "b",
        round_strip.chances(found),
    )
    assert [r.number for r in strip] == [1, 2, 3]
    assert [r.winner for r in strip] == [RoundWinner.team, RoundWinner.team, RoundWinner.opponent]
    assert [r.chance_before for r in strip] == [69.7, 63.9, 63.9]
    assert [r.turning for r in strip] == [False, False, True]
    # round 3 went to b: its own chance, not the 63.9 of the losing team
    assert [r.winner_chance_before for r in strip] == [None, None, 36.1]


def test_a_round_has_the_teams_side_and_how_it_ended() -> None:
    mine = [r for r in league() if r.game_id == "g1" and r.team_id == "b"]
    for r, kind in zip(mine, ("bombExploded", "timeExpired", None), strict=True):
        r.win_type = kind
    strip = round_strip.strip(mine, "g1", "b", "a", {})
    assert [r.side for r in strip] == [Side.defender] * 3
    assert [r.ended for r in strip] == [RoundEnd.spike, RoundEnd.time, None]
