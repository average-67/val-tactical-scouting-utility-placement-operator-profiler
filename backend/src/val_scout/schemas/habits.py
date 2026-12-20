from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import HabitKey, Side
from val_scout.schemas.window import Windowed


class Habit(Out):
    """One habit of the team with the league figure beside it."""

    key: HabitKey = Field(
        description="The habit; pace, trade and operator_gun_buys come once per side. What each "
        "counts: /api/accuracy `habits` says whether it came back in later games. "
        "operator_gun_buys counts rounds in "
        "half and full buys only, not the rounds of /operator `hold`."
    )
    side: Side | None = Field(description="The side it is counted on; null for both.")
    rate: Share = Field(description="The team's count: rounds, or maps for comp.")
    league: Share = Field(
        description="The same count over every other team in the same window and map."
    )
    seen: Share = Field(
        description="count = the team's maps where the habit happened at least once (its count "
        "above 0); total = its maps with a sample; comp: maps on the top comp of its maps."
    )
    comp: list[str] | None = Field(
        description="comp only: the five agents of the team's top comp; null otherwise or with "
        "no comp."
    )


class HabitsOut(Windowed):
    """The team's habits on one map, or on all maps, in the window."""

    habits: list[Habit] = Field(
        description="Furthest from the league first (the gap between `rate` and `league` as "
        "shares); ties in the order pace, trade, operator_gun_buys on defense, post_plant, comp, "
        "spacing, pistol; comp only with a map."
    )
