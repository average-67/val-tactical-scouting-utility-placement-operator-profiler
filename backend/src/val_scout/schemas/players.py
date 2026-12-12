from pydantic import Field

from val_scout.core.evidence import Rate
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
    agents: list[AgentRate] = Field(description="Most maps first (ties by name).")


class PlayersOut(Scoped):
    """The team's players in the window: those with 2+ maps on one map of one event."""

    players: list[Player] = Field(description="Up to 7, most maps first (ties by name).")
