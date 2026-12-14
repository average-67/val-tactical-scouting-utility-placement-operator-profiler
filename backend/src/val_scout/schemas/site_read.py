from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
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
        description="Seconds after the buy phase: the attackers' positions at this time, 20, 40, "
        "60 or 100 (the windows of /maps/operator)."
    )
    area: str = Field(
        description="The named area where 3 or more alive attackers stood (a site, the attacker "
        "spawn or the defender spawn); `mixed` when no area held 3."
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
        description="The team's rounds on the map in the window, by `by_s` then area; a cell of "
        "fewer than 8 rounds is not listed, and one the remainder rule hides has hidden counts."
    )
    league: list[SiteReadCell] = Field(
        description="The same cells over every other team in the same window and map: the "
        "league's read to compare the team's against; in a Last N window, the league of the season "
        "its maps fall in."
    )
