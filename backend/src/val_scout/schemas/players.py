from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped


class AgentRate(Out):
    """One agent of a player's pool in the window."""

    agent: str = Field(description="Agent name.")
    maps: Rate = Field(description="x = the player's maps on it; n = the player's maps.")


class Player(Out):
    """One player of the team with their agent pool in the window."""

    name: str = Field(description="Player handle, the `player` filter value.")
    maps: Rate = Field(description="x = the player's maps for the team; n = the team's maps.")
    agents: list[AgentRate] = Field(
        description="Without `map`: most maps first (ties by name). With `map`: ranked by the "
        "player's last 20 maps (of any map, in the window) played on it, then most maps on it "
        "(ties by name); x and n are the maps on that map in the window, not the last 20."
    )


class PlayersOut(Scoped, Claimed):
    """The team's players in the window: those with 2+ maps on one map of one event.

    `evidence` and `test` are about the agent ranking: repeats with `map`, history without.
    """

    players: list[Player] = Field(description="Up to 7, most maps first (ties by name).")
