from pydantic import Field

from val_scout.core.evidence import Claimed, Evidence, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.scope import Scoped


class SiteHit(Out):
    """How often the round ended on one site."""

    site: str = Field(description="The site's name on the map, as in /spots `callout`.")
    rate: Rate = Field(
        description="x = rounds planted on this site; n = the cell's rounds (`rounds.x`)."
    )


class SiteReadCell(Out):
    """The rounds in which one area held the attackers' majority by one second of the round."""

    by_s: int = Field(
        description="Seconds after the buy phase: 5, 10 or 15, read from the attackers' casts "
        "before then (`evidence` and `test` say how it fared), or the attackers' positions at "
        "20, 40, 60 or 100 s (the windows of /maps/operator; the answer's own `evidence`)."
    )
    evidence: Evidence | None = Field(
        default=None,
        description="The marker of the cast read, set when `by_s` is 5, 10 or 15; null for the "
        "position read, which the answer's `evidence` covers.",
    )
    test: str | None = Field(
        default=None, description="The test behind that marker in /api/reference."
    )
    area: str = Field(
        description="The named area where 3 or more alive attackers stood, or where 3 or more "
        "casts came from at 5, 10 and 15 s (a site, the attacker spawn or the defender spawn); "
        "`mixed` when no area held 3."
    )
    rounds: Rate = Field(
        description="x = rounds with this area as the majority at `by_s`; n = the rounds planted "
        "after `by_s` (the read never sees a position from after the plant)."
    )
    hits: list[SiteHit] = Field(
        description="The site each of those rounds was planted on, most rounds first."
    )


class SiteReadOut(Scoped, Claimed):
    """Where the team's attackers stand by the time into the round, and the site they then plant."""

    cells: list[SiteReadCell] = Field(
        description="The team's rounds on the map in the window, by `by_s` then area."
    )
    league: list[SiteReadCell] = Field(
        description="The same cells over every other team in the same window and map: the "
        "league's read to compare the team's against; in a Last N window, the league of the season "
        "its maps fall in."
    )
