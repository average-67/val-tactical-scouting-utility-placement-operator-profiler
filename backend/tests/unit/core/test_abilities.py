from val_scout.core.abilities import (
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


def test_an_ability_is_an_ultimate_a_kind_or_no_utility() -> None:
    assert not ULTIMATES & (set(CLASS_OF) | NOT_UTILITY)
    assert NOT_UTILITY & set(CLASS_OF) == {"stars"}


def test_every_agent_has_one_role() -> None:
    assert set(ROLE_OF.values()) == set(ROLES)
    assert ROLE_OF["sova"] == "initiator"
    assert ROLE_OF["kayo"] == "initiator"
    assert len(ROLE_OF) == 30


def test_the_tested_rules_read_the_kinds_of_the_research_run() -> None:
    assert rule_kind("barrier-orb", "ABILITY_1") == "wall"  # a placeable in the app
    assert rule_kind("fast-lane", "ABILITY_1") == "other"  # a wall in the app
    assert rule_kind("cascade", "ABILITY_1") == "smoke"
    assert rule_kind("flashpoint", "ULTIMATE") == "ultimate"
    assert rule_smoke("blaze", "ABILITY_1")  # a wall in the app, a smoke when timed
    assert rule_smoke("cascade", "ABILITY_1")
    assert not rule_smoke("cascade", "ULTIMATE")
    assert not rule_smoke("shear", "ABILITY_1")
