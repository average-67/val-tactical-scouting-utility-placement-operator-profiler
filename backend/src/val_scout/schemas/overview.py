from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, GunSource, RoundEnd, Side
from val_scout.schemas.window import Windowed


class MapRecord(Out):
    """The team's record on one map in the window."""

    map: str = Field(description="Map name.")
    maps: Share = Field(description="count = maps won; total = maps played.")
    rounds: Share = Field(description="count = rounds won; total = rounds played.")
    detail: int = Field(
        description="Of the maps played, those with round detail (GRID); result-only maps have "
        "none, and the Operator, utility and spots pages count only these."
    )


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


class NextMap(Out):
    """A map the team picked after a lost map."""

    map: str = Field(description="Map name.")
    rate: Share = Field(
        description="count = times it was the team's next pick after a lost map; total = lost maps "
        "followed by a pick of the team's own."
    )


class BetweenMaps(Out):
    """What the team does between two maps of a series: counted history, no forecast."""

    after_lost_map_pick: list[NextMap] = Field(
        description="The team's own next pick after a lost map (a later map of the series; "
        "deciders and the opponent's picks do not count), most often first (ties by name); "
        "empty without one."
    )
    half_lead_held: Share = Field(
        description="count = maps won; total = maps where the team led after 12 rounds."
    )


class FlashDuels(Out):
    """The team's first duels of a round, by whether a teammate flashed just before it."""

    with_flash: Share = Field(
        description="count = first duels won; total = first duels with a flash cast by a "
        "teammate in the 2 s before the kill."
    )
    without_flash: Share = Field(
        description="count = first duels won; total = first duels with no such flash."
    )


class BuyShare(Out):
    """How often the team made one buy on one side, beside the games it did not play."""

    side: Side = Field(description="attacker or defender.")
    buy: BuyKind = Field(description="Buy kind: eco, half or full.")
    rounds: Share = Field(
        description="count = the team's rounds with this buy on the side; total = its rounds on "
        "the side that are not pistol rounds."
    )
    league: Share = Field(description="The same over the window's games the team did not play.")


class BuyVs(Out):
    """Rounds the team won with one buy against one buy of the opponent, beside the league."""

    buy: BuyKind = Field(description="The team's buy: eco, half or full.")
    against: BuyKind = Field(description="The opponent's buy in the same round.")
    won: Share = Field(description="count = rounds won; total = rounds with this pair of buys.")
    league: Share = Field(description="The same over the window's games the team did not play.")


class BuyStyle(Out):
    """How the team plays one buy, beside the league."""

    buy: BuyKind = Field(description="eco, half or full.")
    won: Share = Field(description="count = rounds won; total = rounds with the buy.")
    first_kill: Share = Field(description="count = rounds the team made the first kill.")
    early_plant: Share = Field(
        description="count = attack rounds with a plant in the first 40 s; total = attack rounds "
        "with the buy."
    )
    operator: Share = Field(description="count = rounds with an Operator at the end of the buy.")
    league_won: Share = Field(description="`won` over the games the team did not play.")
    league_first_kill: Share = Field(
        description="`first_kill` over the games the team did not play."
    )
    league_early_plant: Share = Field(
        description="`early_plant` over the games the team did not play."
    )
    league_operator: Share = Field(description="`operator` over the games the team did not play.")


class RoundEnding(Out):
    """One way the team's rounds end on one side."""

    side: Side = Field(description="The team's side.")
    won: bool = Field(description="True for the rounds it won.")
    ended: RoundEnd = Field(
        description="elimination, spike (it exploded), defuse, or time (it ran out)."
    )
    rounds: Share = Field(
        description="count = rounds that ended this way; total = the rounds of the side with "
        "this result."
    )
    league: Share = Field(description="The same over the window's games the team did not play.")


class GunFrom(Out):
    """Where the main guns the team's players held at the end of the buy came from."""

    source: GunSource = Field(
        description="bought by himself, kept from the round before, dropped (bought by a "
        "teammate), or passed (kept by a teammate)."
    )
    guns: Share = Field(description="count = guns from it; total = guns with a known source.")
    league: Share = Field(description="The same over the window's games the team did not play.")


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
    endings: list[RoundEnding] = Field(
        description="Attack, then defence; won, then lost: how the rounds ended. A record."
    )
    overtime: Share = Field(
        description="count = maps won in overtime; total = maps that went to overtime."
    )
    guns_from: list[GunFrom] = Field(
        description="bought, kept, dropped, passed; empty without round detail. A record."
    )
    pistol: BuyChain = Field(
        description="The team's pistol rounds, the round after a won pistol and the one after that."
    )
    between_maps: BetweenMaps = Field(
        description="What the team does after a lost map and how it holds a half lead."
    )
    duels: FlashDuels = Field(
        description="The first kill of each round, won or lost by the team, with and without a "
        "teammate's flash in the 2 s before it: counted history, no forecast."
    )
    buy_mix: list[BuyShare] = Field(
        description="Per side, then eco, half and full: how often the team made each buy. A "
        "record: the shares repeat into later games only in part."
    )
    buy_vs: list[BuyVs] = Field(
        description="Eco, half, full against eco, half, full: the rounds won. A record."
    )
    buy_style: list[BuyStyle] = Field(
        description="Eco, half, full: rounds won, first kills, early plants, Operators. A record."
    )
    rounds: int = Field(description="Rounds analysed in the window.")
    maps_played: int = Field(description="Maps analysed in the window.")
