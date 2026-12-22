from datetime import UTC, datetime

from val_scout.core.rules import PROTECT_BEST_TEST
from val_scout.evaluate.bootstrap import benjamini_hochberg
from val_scout.evaluate.family import settle
from val_scout.evaluate.protect import Result, Step, holdout


def _at(day: int) -> datetime:
    return datetime(2025, 1, day, tzinfo=UTC)


# team A wins on lotus and loses on bind; every opponent bans lotus first, every league series too
def _league() -> tuple[list[Result], list[Step]]:
    results, steps = [], []
    for i in range(30):
        series, day = f"s{i}", 1 + i
        team, other = f"t{i % 6}", f"t{(i + 1) % 6}"
        for m in ("lotus", "bind"):
            results += [
                Result(team, series, _at(day), m, m == "lotus"),
                Result(other, series, _at(day), m, m != "lotus"),
            ]
            steps += [Step(series, team, "ban", "ascent"), Step(series, other, "ban", "lotus")]
    return results, steps


def test_an_opponent_that_takes_the_best_map_beats_the_league_rate() -> None:
    results, steps = _league()
    best = {str(n.key): n for n in holdout(results, steps)}[PROTECT_BEST_TEST]
    assert best.hit is not None
    assert best.hit.total > 0
    assert best.value is not None


def test_a_series_without_bans_scores_nothing() -> None:
    results, _ = _league()
    assert all(n.hit is None for n in holdout(results, []))


def test_a_note_is_repeats_only_when_the_interval_and_the_cut_pass() -> None:
    notes = holdout(*_league())
    cut = benjamini_hochberg([n.p for n in notes])
    for n, ok, settled in zip(notes, cut, settle(notes), strict=True):
        assert (settled.evidence == "repeats") == (ok and n.low is not None and n.low > 0)


def test_benjamini_hochberg_keeps_the_smallest_p_values_under_the_line() -> None:
    assert benjamini_hochberg([0.001, 0.04, 0.2, None]) == [True, False, False, False]
    assert benjamini_hochberg([0.01, 0.02, 0.03]) == [True, True, True]


def test_the_only_series_with_a_veto_has_no_league_to_compare_with() -> None:
    results = [Result("a", f"s{d}", _at(d), "lotus", won=True) for d in (1, 2, 3, 4)]
    results.append(Result("b", "s4", _at(4), "lotus", won=False))
    assert all(n.hit is None for n in holdout(results, [Step("s4", "b", "ban", "lotus")]))
