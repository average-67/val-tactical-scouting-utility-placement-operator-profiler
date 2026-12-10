from pydantic import Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import VetoAction


class VetoMap(Out):
    """How often the team bans and picks one map."""

    map: str = Field(description="Map name.")
    bans: Rate = Field(description="x = series where the team banned it; n = its vetoed series.")
    picks: Rate = Field(description="x = series where the team picked it; n = the same series.")
    first_bans: Rate = Field(description="x = series where it was the team's first ban.")


class VetoFollow(Out):
    """How often the team picks one map once another is out: history only, not tested."""

    gone: str = Field(description="The map out of the pool before the team's first pick.")
    then: str = Field(description="The map the team then picked.")
    rate: Rate = Field(
        description="x = series with that pick; n = series where `gone` was out first (4+), "
        "x 2+ and above the map's plain pick share."
    )


class VetoUsual(Out):
    """What the team most often did before: history, not a forecast."""

    action: VetoAction = Field(
        description="ban: the map it most often banned first; pick: the map it most often picked "
        "(other than that ban)."
    )
    map: str = Field(description="The map; on a tie in count, the first by name.")
    rate: Rate = Field(
        description="x = series with that first ban or that pick; n = the team's vetoed series; "
        "x is 2+ or there is no entry."
    )


class VetoOut(Out):
    """The team's map bans and picks in the window, from the recorded veto steps."""

    maps: list[VetoMap] = Field(description="Maps the team banned or picked, most banned first.")
    after: list[VetoFollow] = Field(description="Up to 5 'once X is out, they pick Y', strongest.")
    usual: list[VetoUsual] = Field(
        description="From the shares above only: the first ban it made most often, then the pick "
        "it made most often other than that map; most series first, ties by map name. History: "
        "only the return of a first ban within an event was tested, the pick not."
    )
    thin: bool = Field(
        description="True: no first ban or pick reached 2 series, so `usual` is empty."
    )
