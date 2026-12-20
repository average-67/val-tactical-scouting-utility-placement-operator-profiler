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
    """The team's round win rate on one kind of buy, with how the buy was decided."""

    buy: BuyKind = Field(description="Buy kind.")
    won: Share = Field(description="count = rounds won; total = rounds played with this buy.")
    loadout_from: int | None = Field(
        description="Credits: the team's loadout value at the end of the buy phase is at least "
        "this. Null for the pistol rounds, which are the first round of each half whatever the "
        "loadout."
    )
    loadout_below: int | None = Field(
        description="Credits: and under this; null for the pistol rounds and the full buy "
        "(no upper bound)."
    )


class SideRecord(Out):
    """The team's round win rate on one side."""

    side: Side = Field(description="attacker or defender.")
    rounds: Share = Field(
        description="count = rounds won on this side; total = rounds played on it."
    )


class BuyChain(Out):
    """One team's pistol rounds and what followed them."""

    pistol: Share = Field(description="count = pistol rounds won; total = pistol rounds played.")
    conversion: Share = Field(
        description="count = pistol wins followed by a won next round; total = pistol rounds won."
    )
    bonus: Share = Field(
        description="count = conversions followed by a won round after them; total = conversions."
    )


class BuyMatchup(Out):
    """One team's rounds on one buy against the other team's buy."""

    buy: BuyKind = Field(description="This team's buy: eco, half or full.")
    versus: BuyKind = Field(
        description="The other team's buy in the same rounds: eco, half or full."
    )
    won: Share = Field(
        description="count = rounds this team won; total = rounds played on this pairing."
    )


class BuyView(Out):
    """One team's round results by buy."""

    chain: BuyChain = Field(description="Pistol, conversion and bonus rounds.")
    matchups: list[BuyMatchup] = Field(
        description="Nine pairings, by this team's buy (eco, half, full) then the other team's."
    )


class BuyResults(Out):
    """Round results by buy for the team and for the opponents in the same games."""

    team: BuyView = Field(description="The scouted team.")
    opponents: BuyView = Field(
        description="The opponents in the same games, combined: the same rounds seen from their "
        "side."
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
    buys: BuyResults = Field(
        description="Pistol, conversion, bonus and each buy against the other team's buy, for the "
        "team and its opponents. Overtime rounds are left out: every player resets to 5,000 "
        "credits there."
    )
    rounds: int = Field(description="Rounds analysed in the window.")
    maps_played: int = Field(description="Maps analysed in the window.")
