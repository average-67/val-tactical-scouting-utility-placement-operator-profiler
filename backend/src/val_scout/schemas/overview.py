from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped
from val_scout.schemas.enums import BuyKind


class MapRecord(Out):
    """The team's record on one map in the window."""

    map: str = Field(description="Map name.")
    maps: Rate = Field(description="x = maps won; n = maps played.")
    rounds: Rate = Field(description="x = rounds won; n = rounds played.")


class BuyRecord(Out):
    """The team's round win rate on one kind of buy, with how the buy was decided."""

    buy: BuyKind = Field(description="Buy kind.")
    won: Rate = Field(description="x = rounds won; n = rounds played with this buy.")
    loadout_from: int | None = Field(
        description="Credits: the team's loadout value at the end of the buy phase is at least "
        "this. Null for the pistol rounds, which are the first round of each half whatever the "
        "loadout."
    )
    loadout_below: int | None = Field(
        description="Credits: and under this; null for the pistol rounds and the full buy "
        "(no upper bound)."
    )


class OverviewOut(Scoped, Claimed):
    """The team's record, maps played and buy-type win rates: counted history, no strength claim."""

    record: Rate | None = Field(
        description="x = series won; n = series played; hidden when under 2 series; null without "
        "a series."
    )
    maps: list[MapRecord] = Field(description="One per map, most played first (ties by name).")
    economy: list[BuyRecord] = Field(
        description="Round win rate per buy kind (pistol, eco, half, full), in that order; "
        "the n of the four add up to `rounds`."
    )
    rounds: int = Field(description="Rounds analysed in the window.")
    maps_played: int = Field(description="Maps analysed in the window.")
