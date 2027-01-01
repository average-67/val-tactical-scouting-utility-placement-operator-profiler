from val_scout.core.numbers.stats import shrink_mean


def test_shrink_mean_pulls_a_small_sample_towards_the_prior() -> None:
    assert shrink_mean(1.0, 4, 0.5, 4) == 0.75
    assert shrink_mean(1.0, 0, 0.5, 4) == 0.5
    assert shrink_mean(0.2, 400, 0.5, 4) < 0.21
