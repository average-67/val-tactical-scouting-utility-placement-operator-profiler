from val_scout.core.agents.abilities import (
    CLASS_OF,
    CLASSES,
    MOVEMENT,
    NOT_UTILITY,
    ULTIMATES,
    kind_of,
    rule_kind,
    rule_smoke,
    utility_class,
)
from val_scout.core.agents.agents import ROLE_OF


def test_walls_are_their_own_kind_and_movement_is_other() -> None:
    assert {kind_of(a) for a in ("shear", "fast-lane", "blaze", "high-tide")} == {"wall"}
    assert {kind_of(a) for a in MOVEMENT} == {"other"}
    assert not MOVEMENT & set(CLASS_OF)
    assert kind_of("trapwire") == "placeable"
    assert kind_of("never-heard") == "other"


def test_every_kind_is_a_class_and_an_ultimate_slot_wins() -> None:
    assert set(CLASS_OF.values()) <= set(CLASSES)
    assert utility_class("blaze", "ultimate") == "ultimate"


def test_an_ability_is_an_ultimate_a_kind_or_no_utility() -> None:
    assert not ULTIMATES & (set(CLASS_OF) | NOT_UTILITY)
    assert NOT_UTILITY & set(CLASS_OF) == {"stars"}


def test_every_agent_has_one_role() -> None:
    assert set(ROLE_OF.values()) == {"duelist", "initiator", "controller", "sentinel"}
    assert ROLE_OF["sova"] == "initiator"
    assert ROLE_OF["kayo"] == "initiator"
    assert len(ROLE_OF) == 30


def test_the_tested_rules_read_the_kinds_of_the_research_run() -> None:
    assert rule_kind("barrier-orb", "ability 1") == "wall"
    assert rule_kind("fast-lane", "ability 1") == "other"
    assert rule_kind("cascade", "ability 1") == "smoke"
    assert rule_kind("flashpoint", "ultimate") == "ultimate"
    assert rule_smoke("blaze", "ability 1")
    assert rule_smoke("cascade", "ability 1")
    assert not rule_smoke("cascade", "ultimate")
    assert not rule_smoke("shear", "ability 1")
