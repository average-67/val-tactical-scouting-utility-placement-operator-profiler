from datetime import UTC, datetime

import pytest

from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.direction import Chance, compare, verdict
from val_scout.schemas.enums import AccuracyKind


def _chances(*, keeps: bool) -> list[Chance]:
    out = []
    for series in range(60):
        for t in range(6):
            high = t % 2 if keeps else (series // 3 + t) % 2
            out.append(
                Chance(
                    series * 10 + t,
                    series,
                    datetime(2026, 1, 1, series % 24, series // 24, tzinfo=UTC),
                    f"t{t}",
                    f"t{t}",
                    f"t{t}",
                    "lotus",
                    9 if high else 1,
                    10,
                )
            )
    return out


def test_teams_that_stay_above_the_others_are_a_call() -> None:
    found = compare(_chances(keeps=True), 30, {})
    note = verdict(found, AccuracyKind.operator_hold_by_map, "")
    assert note.evidence == "repeats"
    assert note.hit is not None
    assert note.league is not None
    assert note.hit.total == note.league.total
    assert note.hit.count > note.league.count


def test_teams_that_change_sides_are_history() -> None:
    found = compare(_chances(keeps=False), 30, {})
    assert verdict(found, AccuracyKind.operator_hold_by_map, "").evidence == "history"


def test_the_share_gain_is_the_team_hit_share_minus_the_baseline() -> None:
    found = share_gain({"1": (6, 10, 2, 10), "2": (4, 10, 3, 10)})
    assert found.value == pytest.approx(0.25)
    assert found.baseline == pytest.approx(0.25)
    assert found.counts == (10, 20, 5, 20)
