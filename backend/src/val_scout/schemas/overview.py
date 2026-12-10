from pydantic import Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out


class MapRecord(Out):
    """The team's record on one map in the window."""

    map: str = Field(description="Map name.")
    maps: Rate = Field(description="x = maps won; n = maps played.")
    rounds: Rate = Field(description="x = rounds won; n = rounds played.")


class OverviewOut(Out):
    """The team's record and map pool in the window, with the sample behind them."""

    record: Rate | None = Field(
        description="x = series won; n = series played; hidden when under 2 series; null without "
        "a series."
    )
    maps: list[MapRecord] = Field(description="One per map, most played first (ties by name).")
    rounds: int = Field(description="Rounds analysed in the window.")
    maps_played: int = Field(description="Maps analysed in the window.")
