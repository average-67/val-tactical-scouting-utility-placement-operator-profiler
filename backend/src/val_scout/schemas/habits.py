from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.enums import HabitKey, Side, Strength
from val_scout.schemas.scope import Scoped


class Habit(Claimed):
    """One habit of the team with the league figure beside it, and the evidence behind it."""

    key: HabitKey = Field(
        description="The habit; pace, trade and operator_gun_buys come once per side. What each "
        "counts and the test behind `test`: /api/reference. operator_gun_buys counts rounds in "
        "half and full buys only, not the rounds of /operator `hold`."
    )
    side: Side | None = Field(description="The side it is counted on; null for both.")
    rate: Rate = Field(description="The team's count, in the unit given.")
    league: Rate = Field(
        description="The same count over every other team in the same window and map."
    )
    shrunk: float | None = Field(
        description="The team's share pulled towards the league's on the same map by 100 to 300 "
        "pseudo-units (core/rules.py `SHRINK`), 0..1: what to expect next, where `rate` is what "
        "was counted. Null for comp or when a rate is hidden."
    )
    strength: Strength = Field(
        description="How strongly the habit repeated in its held-out test, read from the same "
        "evaluation as /api/reference (the cutoffs are there): strong, moderate, weak or none."
    )
    seen: Rate = Field(
        description="x = the team's maps where the habit happened at least once (its count above "
        "0); n = its maps with a sample; comp: maps on the top comp of its maps."
    )
    comp: list[str] | None = Field(
        description="comp only: the five agents of the team's top comp; null otherwise or with "
        "no comp."
    )


class HabitsOut(Scoped):
    """The team's habits on one map, or on all maps, in the window."""

    habits: list[Habit] = Field(
        description="Furthest from the league first (the gap between `rate` and `league` as "
        "shares); ties in the order pace, trade, operator_gun_buys on defense, post_plant, comp, "
        "spacing, pistol; comp only with a map."
    )
