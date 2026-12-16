from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.enums import HabitKey, HabitStrength, Side
from val_scout.schemas.scope import Scoped


class Recent(Claimed):
    """The team's last series of a habit blended into its rate."""

    rate: Rate = Field(description="The team's count in its last 3 series of the window.")
    series: int = Field(description="Series in `rate`, at most 3.")
    blend: float = Field(
        description="`rate` and 10 pseudo-rounds of `shrunk`, 0..1: what to expect next when the "
        "last series count more; /api/reference `test` says whether that beat `shrunk`."
    )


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
        "was counted. Null for comp."
    )
    strength: HabitStrength = Field(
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
    recent: Recent | None = Field(
        default=None,
        exclude_if=lambda v: v is None,
        description="light_buy on all maps only: the last 3 series blended into the rate.",
    )


class HabitsOut(Scoped):
    """The team's habits on one map, or on all maps, in the window."""

    habits: list[Habit] = Field(
        description="Furthest from the league first (the gap between `rate` and `league` as "
        "shares); ties in the order pace, trade, operator_gun_buys on defense, post_plant, comp, "
        "spacing, pistol; comp only with a map."
    )
