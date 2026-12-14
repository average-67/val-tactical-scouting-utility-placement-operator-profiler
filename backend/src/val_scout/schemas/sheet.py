from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.matchup import Counter, OperatorSummary
from val_scout.schemas.scope import Scoped
from val_scout.schemas.spots import Spot
from val_scout.schemas.veto import VetoMap


class SheetRate(Claimed):
    """One figure of the map's page with its evidence."""

    rate: Rate = Field(description="The figure's count, in the unit given.")


class SheetComp(Claimed):
    """The top comp of the map's page with its evidence."""

    agents: list[str] = Field(description="The five agents of the team's top comp; empty if none.")


class SheetMap(Out):
    """One map of the predicted pool, on one page."""

    map: str = Field(description="Map name.")
    veto: VetoMap | None = Field(
        description="How often the team bans and picks it; null under 2 vetoed series."
    )
    pistol: SheetRate = Field(description="x = pistol rounds won; n = pistol rounds.")
    post_plant: SheetRate = Field(description="x = attack rounds won after planting; n = plants.")
    comp: SheetComp = Field(description="The team's top comp on the map.")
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
        description="The team's maps in the window that are in the active pool (`pool` of /veto), "
        "most played first; every map it played when no veto is stored."
    )
