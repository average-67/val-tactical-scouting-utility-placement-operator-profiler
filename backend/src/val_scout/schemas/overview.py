from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, Side
from val_scout.schemas.scope import Scoped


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


class SideRecord(Out):
    """The team's round win rate on one side."""

    side: Side = Field(description="attacker or defender.")
    rounds: Rate = Field(description="x = rounds won on this side; n = rounds played on it.")


class BuyChain(Out):
    """One team's pistol rounds and what followed them."""

    pistol: Rate = Field(description="x = pistol rounds won; n = pistol rounds played.")
    conversion: Rate = Field(
        description="x = pistol wins followed by a won next round; n = pistol rounds won."
    )
    bonus: Rate = Field(
        description="x = conversions followed by a won round after them; n = conversions."
    )


class BuyMatchup(Out):
    """One team's rounds on one buy against the other team's buy."""

    buy: BuyKind = Field(description="This team's buy: eco, half or full.")
    versus: BuyKind = Field(
        description="The other team's buy in the same rounds: eco, half or full."
    )
    won: Rate = Field(description="x = rounds this team won; n = rounds played on this pairing.")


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


class OverviewOut(Scoped, Claimed):
    """The team's record, maps played and buy-type win rates: counted history, no strength claim."""

    record: Rate | None = Field(
        description="x = series won; n = series played; null without a series."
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
