from pydantic import Field

from val_scout.schemas.base import Out
from val_scout.schemas.habits import Habit
from val_scout.schemas.matchup import Counter, OperatorSummary
from val_scout.schemas.spots import Spot
from val_scout.schemas.veto import VetoMap
from val_scout.schemas.window import Windowed


class SheetMap(Out):
    """One map of the predicted pool, on one page."""

    map: str = Field(description="Map name.")
    veto: VetoMap | None = Field(
        description="How often the team bans and picks it; null without a vetoed series."
    )
    pistol: Habit = Field(description="The `pistol` row of /habits on this map.")
    post_plant: Habit = Field(description="The `post_plant` row of /habits on this map.")
    comp: Habit | None = Field(
        description="The `comp` row of /habits on this map; null with no comp."
    )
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


class SheetOut(Windowed):
    """The one-page sheet on a team, against one opponent when given, from stored answers."""

    maps: list[SheetMap] = Field(
        description="The team's maps in the window that are in the active pool (`pool` of /veto), "
        "most played first; every map it played when no veto is stored."
    )
