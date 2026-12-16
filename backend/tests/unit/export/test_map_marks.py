from support.spots import spot
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import CARD_HOLDS_TEST, CONCENTRATION_TEST, OPERATOR_WINDOWS_TEST
from val_scout.export.map_jobs import _timed
from val_scout.export.marks import Marks, marked
from val_scout.schemas.enums import Unit, Weapon
from val_scout.schemas.operator_timing import OperatorTimingOut
from val_scout.schemas.spots import Check, Concentration
from val_scout.services.maps import layer


def _model() -> OperatorTimingOut:
    return OperatorTimingOut(
        evidence=Evidence.history,
        windows=[],
        league=[],
        layer=layer("lotus", []),
    )


def test_a_passed_operator_test_marks_the_operator_timing_only() -> None:
    marked = _timed(_model(), Weapon.operator, Evidence.repeats)
    assert (marked.evidence, marked.test) == (Evidence.repeats, OPERATOR_WINDOWS_TEST)
    other = _timed(_model(), Weapon.outlaw, Evidence.repeats)
    assert (other.evidence, other.test) == (Evidence.history, None)


def test_a_test_that_did_not_pass_leaves_history() -> None:
    kept = _timed(_model(), Weapon.operator, Evidence.history)
    assert (kept.evidence, kept.test) == (Evidence.history, None)


def test_a_spot_takes_the_markers_of_its_concentration_and_check() -> None:
    plain = spot(1, 4, 8)
    assert marked(plain, Marks(concentration=Evidence.repeats)) is plain
    rate = Rate(x=4, n=8, unit=Unit.rounds)
    both = plain.model_copy(
        update={
            "concentration": Concentration(
                evidence=Evidence.history, test=CONCENTRATION_TEST, top=rate, warn=False
            ),
            "check": Check(
                evidence=Evidence.history,
                test=CARD_HOLDS_TEST,
                older=rate,
                newer=rate,
                holds=True,
            ),
        }
    )
    out = marked(both, Marks(concentration=Evidence.repeats, card=Evidence.history))
    assert out.concentration is not None
    assert out.check is not None
    assert (out.concentration.evidence, out.check.evidence) == (
        Evidence.repeats,
        Evidence.history,
    )
