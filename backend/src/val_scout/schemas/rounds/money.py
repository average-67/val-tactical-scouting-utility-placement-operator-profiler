from pydantic import Field

from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side


class Credits(Out):
    """Credits of a whole team in one round, on average, by round of a half."""

    by_round: list[int | None] = Field(
        description="Rounds 1 to 12 of a half in order: the first is rounds 1 and 13 of a map; "
        "null without such a round."
    )
    middle: int | None = Field(
        default=None,
        description="Rounds 4 to 11 of a half together: past the pistol and the two rounds it "
        "decides, before the last one, where nobody saves; null without such a round.",
    )


class LeagueCredits(Credits):
    """The same for a league, each round weighted as often as the team played it."""

    clear: bool = Field(
        description="The team's `middle` differs by more than chance: over twice the standard "
        "error, counted over maps, with 8 or more maps of the team and of the league."
    )


class MoneyLeague(Out):
    """The money of the games the team did not play."""

    name: str | None = Field(
        default=None,
        description="The competition the team played most of its maps of the window in, for "
        "example `VCT Americas`; null: every game of the window.",
    )
    maps: int = Field(description="Maps counted.")
    gear: LeagueCredits = Field(description="As the team's `gear`.")
    left: LeagueCredits = Field(description="As the team's `left`.")


class Money(Out):
    """The team's gear and credits by round of a half, overtime left out, beside the league's."""

    side: Side | None = Field(
        default=None, description="The side the rounds were played on; null for both."
    )
    maps: int = Field(
        description="The team's maps counted. Rounds are numbered as they were decided; a map "
        "whose feed mixes attack and defence in a half is left out, here and in the leagues."
    )
    rounds: int = Field(description="The team's rounds behind `middle`.")
    maps_by_round: list[int] = Field(description="The team's maps behind each value of `by_round`.")
    gear: Credits = Field(
        description="What the weapons, armour and abilities of the five players are worth when "
        "the buy phase ends."
    )
    left: Credits = Field(description="Credits the five players still have when it ends.")
    leagues: list[MoneyLeague] = Field(
        description="Every game first, then the team's own competition when it is not all of the "
        "maps counted."
    )
