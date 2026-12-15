from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out


class WinChance(Claimed):
    """A team's chance of winning one map against another, from both teams' map results."""

    p: float = Field(description="The first team's chance of winning the map, 0..1, 3 decimals.")
    n_a: int = Field(description="Maps behind the first team's rating: the sample size of `p`.")
    n_b: int = Field(description="Maps behind the second team's rating.")
    ready: bool = Field(
        description="True when both teams have 10+ maps; under that `p` is a lead, not a chance."
    )
    bin: str = Field(
        description="The band of `p`: /api/reference `win_bands` gives, per `bin`, how often a "
        "team in that band won (x/n maps)."
    )


class WinBand(Out):
    """How often a team in one band of `p` won its map, over the latest season."""

    bin: str = Field(description="The band, `<low>_<high>` in percent.")
    rate: Rate = Field(description="x = maps won by teams in the band; n = maps they played.")


class RatingOut(Out):
    """One team's rating after its latest map."""

    rating: float = Field(description="The team's rating after its latest map.")
    played: int = Field(description="Maps the rating was built from.")
    won: int = Field(description="Of those, maps won.")


class RatingFitOut(Claimed):
    """The one scale that turns a rating gap into a chance, and the test behind the chance."""

    scale: float = Field(description="Logit units per rating point.")
