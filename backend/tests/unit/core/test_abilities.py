from val_scout.core.abilities import CLASS_OF, CLASSES, MOVEMENT, kind_of, utility_class
from val_scout.core.agents import ROLE_OF, ROLES


def test_walls_are_their_own_kind_and_movement_is_other() -> None:
    assert {kind_of(a) for a in ("shear", "fast-lane", "blaze", "high-tide")} == {"wall"}
    assert {kind_of(a) for a in MOVEMENT} == {"other"}
    assert not MOVEMENT & set(CLASS_OF)  # movement builds no spot
    assert kind_of("trapwire") == "placeable"
    assert kind_of("never-heard") == "other"


def test_every_kind_is_a_class_and_an_ultimate_slot_wins() -> None:
    assert set(CLASS_OF.values()) <= set(CLASSES)
    assert utility_class("blaze", "ULTIMATE") == "ultimate"


def test_every_agent_has_one_role() -> None:
    assert set(ROLE_OF.values()) == set(ROLES)
    assert ROLE_OF["sova"] == "initiator"
    assert ROLE_OF["kayo"] == "initiator"
    assert len(ROLE_OF) == 30
