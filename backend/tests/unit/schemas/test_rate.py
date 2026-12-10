from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Unit


def test_rate_fields() -> None:
    fields = set(Rate(x=3, n=10, unit=Unit.rounds).model_dump())
    assert fields == {"x", "n", "unit", "hidden", "low", "high", "thin"}


def test_rate_thin_and_empty() -> None:
    empty = Rate(x=0, n=0, unit=Unit.rounds)
    assert (empty.low, empty.high) == (None, None)
    assert Rate(x=1, n=7, unit=Unit.rounds).thin
    assert not Rate(x=1, n=8, unit=Unit.rounds).thin


def test_a_hidden_rate_is_empty_but_flagged() -> None:
    r = Rate(x=0, n=0, unit=Unit.maps, hidden=True)
    assert r.model_dump(mode="json")["hidden"] is True
    assert not Rate(x=0, n=0, unit=Unit.maps).hidden


def test_unit_json_value() -> None:
    assert Rate(x=1, n=2, unit=Unit.rounds).model_dump(mode="json")["unit"] == "rounds"
