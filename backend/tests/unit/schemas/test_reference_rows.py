# The test rows share their base fields, with the same names in both apps.

from val_scout.schemas import reference
from val_scout.schemas.reference import EvalBase, EvalRow

SHARED = ["kind", "hit", "league", "gain", "gain_low", "gain_high", "evidence"]


def test_the_eval_row_extends_the_shared_base() -> None:
    assert list(EvalBase.model_fields) == SHARED
    assert issubclass(EvalRow, EvalBase)
    assert set(EvalRow.model_fields) == {"key", *SHARED}


def test_the_test_note_is_typed() -> None:
    fields = reference.TestNote.model_fields
    assert {
        "key",
        "evidence",
        "statistic",
        "value",
        "low",
        "high",
        "hit",
        "league",
    } <= fields.keys()
    assert not any(f.annotation is dict for f in fields.values())
