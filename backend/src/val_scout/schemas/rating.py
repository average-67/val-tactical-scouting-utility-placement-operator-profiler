from pydantic import Field

from val_scout.core.evidence import Claimed, Evidence, Rate
from val_scout.schemas.base import Out


class WinEstimate(Claimed):
    """The first team's chance of winning one map against the second, from both teams' map results.

    `test` is win_estimate: in /api/reference `win_bands` give, per band, how often a team in
    that band won (`band_<low>_<high>`). There is no side term: a map has no home side.
    """

    chance: float = Field(description="`team`'s chance of winning the map, 0..1, 3 decimals.")
    band: str = Field(
        description="The band of `chance`: the key of /api/reference `win_bands` is `band_` plus "
        "this."
    )
    ready: bool = Field(
        description="True when both teams have 10+ maps; under that `chance` is a lead, not an "
        "estimate."
    )
    records: dict[str, Rate] = Field(
        description="Team slug -> the maps its rating was built from, all windows up to its "
        "latest map: x = maps won; n = maps played."
    )


class WinBand(Out):
    """How often a team in one band of `chance` won its map, over the latest season."""

    band: str = Field(description="The band, `band_<low>_<high>` in percent.")
    rate: Rate = Field(description="x = maps won by teams in the band; n = maps they played.")


class RatingOut(Out):
    """One team's rating after its latest map."""

    rating: float = Field(description="The team's rating after its latest map.")
    played: int = Field(description="Maps the rating was built from.")
    won: int = Field(description="Of those, maps won.")


class RatingFitOut(Claimed):
    """The one scale that turns a rating gap into a chance, and the test behind the chance."""

    scale: float = Field(description="Logit units per rating point.")
    under_ready_evidence: Evidence = Field(
        description="The marker of a chance while a team has under 10 maps (`ready` false), from "
        "its own test `under_ready_test`; `evidence` marks the ready chance."
    )
    under_ready_test: str | None = Field(
        default=None, description="Key of the test behind `under_ready_evidence`."
    )
