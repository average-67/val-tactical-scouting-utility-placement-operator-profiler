from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out


class WinEstimate(Out):
    """The first team's chance of winning one map against the second, from both teams' map results.

    The test is win_estimate in /api/accuracy. There is no side term: a map has no home side.
    """

    chance: float = Field(description="`team`'s chance of winning the map, 0..1, 3 decimals.")
    band: str = Field(description="The band of `chance`: `band_<low>_<high>` in percent.")
    ready: bool = Field(
        description="True when both teams have 10+ maps; under that `chance` is a lead, not an "
        "estimate."
    )
    records: dict[str, Share] = Field(
        description="Team slug -> the maps its rating was built from, all windows up to its "
        "latest map: count = maps won; total = maps played."
    )


class WinBand(Out):
    """How often a team in one band of `chance` won its map, over the latest season."""

    band: str = Field(description="The band, `band_<low>_<high>` in percent.")
    rate: Share = Field(
        description="count = maps won by teams in the band; total = maps they played."
    )


class RatingOut(Out):
    """One team's rating after its latest map."""

    rating: float = Field(description="The team's rating after its latest map.")
    played: int = Field(description="Maps the rating was built from.")
    won: int = Field(description="Of those, maps won.")


class RatingFitOut(Out):
    """The one scale that turns a rating gap into a chance."""

    scale: float = Field(description="Logit units per rating point.")
