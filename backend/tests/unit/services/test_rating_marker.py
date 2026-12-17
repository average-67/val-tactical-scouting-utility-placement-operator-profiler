from val_scout.core.evidence import Evidence
from val_scout.schemas.rating import RatingFitOut, RatingOut
from val_scout.services.rating import chance

FIT = RatingFitOut(
    scale=0.005,
    evidence=Evidence.estimated,
    test="win_estimate",
    under_ready_evidence=Evidence.history,
    under_ready_test="win_estimate_under_ready",
)


def _team(played: int) -> RatingOut:
    return RatingOut(rating=1500.0, played=played, won=played // 2)


def test_a_ready_chance_carries_the_ready_test() -> None:
    got = chance(_team(12), _team(10), FIT, ("a", "b"))
    assert (got.ready, got.evidence, got.test) == (True, Evidence.estimated, "win_estimate")


def test_an_under_ready_chance_carries_the_under_ready_test() -> None:
    got = chance(_team(12), _team(9), FIT, ("a", "b"))
    assert (got.ready, got.evidence, got.test) == (
        False,
        Evidence.history,
        "win_estimate_under_ready",
    )
