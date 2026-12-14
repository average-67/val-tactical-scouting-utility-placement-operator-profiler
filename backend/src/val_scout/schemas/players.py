from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.scope import Scoped


class AgentRate(Out):
    """One agent of a player's pool in the window."""

    agent: str = Field(description="Agent name.")
    maps: Rate = Field(description="x = the player's maps on it; n = the player's maps.")


class FollowUp(Claimed):
    """What a player's team did after he cast one ability: a proxy, the caster's position."""

    ability: str = Field(description="Ability name, lower case, the same as in `/spots`.")
    rate: Rate = Field(
        description="x = casts followed up: a teammate killed within 5 seconds, the victim within "
        "20 m of the caster's position (the caster's, not where the utility landed); n = the "
        "player's casts of it in the first 100 seconds of the rounds. 50 or more casts only."
    )
    league: Rate = Field(
        description="The same count over every other team's casts of the ability in the same "
        "window and map."
    )
    shrunk: float | None = Field(
        description="The share pulled towards the league's by 100 casts (`FOLLOW_SHRINK` in "
        "core/rules.py), 0..1; null when the league has no casts."
    )


class Player(Claimed):
    """One player of the team with their agent pool in the window.

    `evidence` and `test` are about the agent ranking: repeats with `map`, history without. The
    follow-up rows carry their own.
    """

    name: str = Field(description="Player handle, the `player` filter value.")
    maps: Rate = Field(description="x = the player's maps for the team; n = the team's maps.")
    agents: list[AgentRate] = Field(
        description="Without `map`: most maps first (ties by name). With `map`: ranked by the "
        "player's last 20 maps (of any map, in the window) played on it, then most maps on it "
        "(ties by name); x and n are the maps on that map in the window, not the last 20."
    )
    follow_ups: list[FollowUp] = Field(
        default=[],
        description="Initiator abilities the player cast 50 or more times in the window and map, "
        "most casts first (ties by ability): what followed the cast, history, not a forecast.",
    )


class PlayersOut(Scoped):
    """The team's players in the window: those with 2+ maps on one map of one event."""

    players: list[Player] = Field(description="Up to 7, most maps first (ties by name).")
