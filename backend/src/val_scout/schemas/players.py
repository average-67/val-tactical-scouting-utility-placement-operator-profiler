from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.window import Windowed


class AgentRate(Out):
    """One agent of a player's pool in the window."""

    agent: str = Field(description="Agent name.")
    maps: Share = Field(description="count = the player's maps on it; total = the player's maps.")


class Lurk(Out):
    """How often a player stands far from the rest of the attack, and where."""

    rounds: Share = Field(
        description="count = attack rounds he stood 30 m or more from the mean of the other "
        "attackers alive, at 20, 40 or 60 s into the round (4 or more alive); total = his attack "
        "rounds with such a sample. A record, not a forecast."
    )
    map: str | None = Field(description="Map of the top place; null when he never lurked.")
    callout: str | None = Field(
        description="Game place name nearest where he most often first stood that far out, with "
        "`map`; null when he never lurked or the place is off the map."
    )


class Player(Out):
    """One player of the team with their agent pool in the window."""

    name: str = Field(description="Player handle, the `player` filter value.")
    played: Share = Field(
        description="count = the player's maps for the team; total = the team's maps."
    )
    agents: list[AgentRate] = Field(
        description="Without `map`: most maps first (ties by name). With `map`: ranked by the "
        "player's last 20 maps (of any map, in the window) played on it, then most maps on it "
        "(ties by name); count and total are the maps on that map in the window, not the last 20."
    )
    rounds: int = Field(description="Rounds the player played for the team in the slice.")
    opening: Share = Field(
        description="count = rounds he made the round's first kill (after the buy phase); total "
        "= `rounds`."
    )
    operator_survival: Share | None = Field(
        description="Over every map of the window; null with `map` or when he never held the "
        "Operator: count = rounds he was not killed in; total = rounds he held the Operator at "
        "the end of the buy phase."
    )
    lurks: Lurk | None = Field(
        default=None, description="Null when no attack round of his has a position sample."
    )
    league_operator_survival: Share | None = Field(
        description="The same over every other team's players in the window; null without any "
        "round."
    )


class PlayersOut(Windowed):
    """The team's players in the window."""

    players: list[Player] = Field(description="Up to 7, most maps first (ties by name).")
