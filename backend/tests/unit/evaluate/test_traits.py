from datetime import UTC, datetime

from val_scout.evaluate.traits import PlayerEvent
from val_scout.evaluate.traits import test as trait_test


def _events(*, steady: bool) -> list[PlayerEvent]:
    out = []
    for p in range(10):
        for n, event in enumerate(("a", "b")):
            survived = p / 10 if steady or n == 0 else (9 - p) / 10
            out.append(
                PlayerEvent(
                    f"p{p}",
                    event,
                    "jett",
                    datetime(2025 + n, 1, 1, tzinfo=UTC),
                    200,
                    round(200 * (1 - survived)),
                    100 + (p * 7) % 5,
                )
            )
    return out


def test_a_trait_that_a_player_keeps_repeats_at_his_next_event() -> None:
    note = trait_test(_events(steady=True))
    assert note.value is not None
    assert note.value > 0.9
    assert (note.maps, note.teams) == (10, 10)


def test_a_trait_that_flips_does_not_repeat() -> None:
    note = trait_test(_events(steady=False))
    assert note.value is not None
    assert note.value < 0


def test_players_under_150_rounds_are_left_out() -> None:
    short = [e._replace(rounds=100) for e in _events(steady=True)]
    assert trait_test(short).value is None
