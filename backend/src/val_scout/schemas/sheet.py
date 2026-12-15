from pydantic import Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped
from val_scout.schemas.enums import HabitKey
from val_scout.schemas.matchup import Counter, OperatorSummary
from val_scout.schemas.spots import Spot
from val_scout.schemas.veto import VetoMap


class Chip(Out):
    """The tag of one figure on the map's page: whether it repeats."""

    field: HabitKey = Field(description="The figure it tags: pistol, post_plant or comp.")
    repeats: bool = Field(
        description="True: the habit test showed it carries to later games; false: history only."
    )


class SheetMap(Out):
    """One map of the predicted pool, on one page."""

    map: str = Field(description="Map name.")
    veto: VetoMap | None = Field(
        description="How often the team bans and picks it; null without a vetoed series."
    )
    pistol: Rate = Field(description="x = pistol rounds won; n = pistol rounds (history only).")
    post_plant: Rate = Field(description="x = attack rounds won after planting; n = plants.")
    chips: list[Chip] = Field(
        description="One tag per figure above (pistol, post_plant, comp), the same words as "
        "`Habit.repeats`, so a page prints without the habits answer."
    )
    comp: list[str] = Field(description="The five agents of the team's top comp; empty if none.")
    operator: OperatorSummary = Field(
        description="Rounds with an Operator held on this map; the main holder of the window."
    )
    defaults: list[Spot] = Field(
        description="Up to 3 setups: spots with most casts before 20 s, most rounds first."
    )
    counters: list[Counter] = Field(
        description="Up to 3 defense spots with the opponent's casts near them; empty without "
        "`opponent`."
    )


class SheetOut(Scoped):
    """The one-page sheet on a team, against one opponent when given, from stored answers."""

    maps: list[SheetMap] = Field(
        description="The predicted pool: the team's maps in the window, most played first, "
        "without a map it bans in most of its vetoed series."
    )
