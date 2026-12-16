from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import TraitKey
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


class Trait(Claimed):
    """One per-round figure of a player against the league's players on the same agent."""

    trait: TraitKey = Field(
        description="survived_per_round: rounds the player was not killed in; operator_survival: "
        "the same in the rounds he held the Operator at the end of the buy phase."
    )
    played: Rate = Field(
        description="x = rounds survived; n = rounds played (held, for the Operator)."
    )
    value: float = Field(description="x/n of `played`, 0..1, 3 decimals.")
    league: float | None = Field(
        description="The same share over every other team's players with that main agent (the "
        "player's most played one) in the window, 0..1; null without any round."
    )
    rank: int | None = Field(
        description="1 = the highest value among the window's players with the same main agent "
        "and 150+ rounds; null under 150 rounds, and for operator_survival."
    )
    ranked: int = Field(description="Players in that ranking; 0 when `rank` is null.")


class Player(Claimed):
    """One player of the team with their agent pool in the window.

    `evidence` and `test` are about the agent ranking: repeats with `map`, history without. The
    follow-up rows carry their own.
    """

    name: str = Field(description="Player handle, the `player` filter value.")
    played: Rate = Field(description="x = the player's maps for the team; n = the team's maps.")
    agents: list[AgentRate] = Field(
        description="Without `map`: most maps first (ties by name). With `map`: ranked by the "
        "player's last 20 maps (of any map, in the window) played on it, then most maps on it "
        "(ties by name); x and n are the maps on that map in the window, not the last 20."
    )
    traits: list[Trait] = Field(
        default=[],
        description="Per-round figures over every map of the window, empty with `map`: "
        "survived_per_round first (`repeats` when its held-out test passed, else history), then "
        "operator_survival (history) when he held the Operator.",
    )
    follow_ups: list[FollowUp] = Field(
        default=[],
        description="Initiator abilities the player cast 50 or more times in the window and map, "
        "most casts first (ties by ability): what followed the cast, history, not a forecast.",
    )


class PlayersOut(Scoped):
    """The team's players in the window."""

    players: list[Player] = Field(description="Up to 7, most maps first (ties by name).")
