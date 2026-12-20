from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, Side
from val_scout.schemas.window import Windowed


class MapRecord(Out):
    """The team's record on one map in the window."""

    map: str = Field(description="Map name.")
    maps: Share = Field(description="count = maps won; total = maps played.")
    rounds: Share = Field(description="count = rounds won; total = rounds played.")


class BuyRecord(Out):
    """The team's round win rate on one kind of buy."""

    buy: BuyKind = Field(description="Buy kind.")
    won: Share = Field(description="count = rounds won; total = rounds played with this buy.")


class SideRecord(Out):
    """The team's round win rate on one side."""

    side: Side = Field(description="attacker or defender.")
    rounds: Share = Field(
        description="count = rounds won on this side; total = rounds played on it."
    )


class BuyChain(Out):
    """The team's pistol rounds and what followed them."""

    pistol: Share = Field(description="count = pistol rounds won; total = pistol rounds played.")
    conversion: Share = Field(
        description="count = pistol wins followed by a won next round; total = pistol rounds won."
    )
    bonus: Share = Field(
        description="count = conversions followed by a won round after them; total = conversions."
    )


class OverviewOut(Windowed):
    """The team's record, maps played and buy-type win rates: counted history, no strength claim."""

    record: Share | None = Field(
        description="count = series won; total = series played; null without a series."
    )
    maps: list[MapRecord] = Field(description="One per map, most played first (ties by name).")
    economy: list[BuyRecord] = Field(
        description="Round win rate per buy kind (pistol, eco, half, full), in that order; "
        "the n of the four add up to `rounds`."
    )
    sides: list[SideRecord] = Field(
        description="Round win rate per side (attacker, defender), in that order; the n of the "
        "two add up to `rounds`."
    )
    pistol: BuyChain = Field(
        description="The team's pistol rounds, the round after a won pistol and the one after that."
    )
    rounds: int = Field(description="Rounds analysed in the window.")
    maps_played: int = Field(description="Maps analysed in the window.")
