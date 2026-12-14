from pydantic import Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, Weapon
from val_scout.schemas.scope import Scoped


class BySide(Out):
    """One rate per side."""

    attacker: Rate = Field(description="On attack.")
    defender: Rate = Field(description="On defense.")


class MapHold(Out):
    """How often the team holds the Operator on one map."""

    map: str = Field(description="Map name.")
    hold: Rate = Field(description="x = rounds with an Operator held; n = the team's rounds.")


class HolderBlock(Out):
    """The whole Operator page counted for one holder: the rows a `player` or `agent` cut keeps."""

    held: Rate = Field(
        description="x = rounds a player of this holder held the weapon; n = rounds the team held "
        "one. Listed on 2+ maps only; the rest is not listed."
    )
    maps: Rate = Field(
        description="x = maps on which a player of this holder held the weapon; n = the team's "
        "maps. Listed rows are 2+ maps."
    )
    hold: BySide = Field(
        description="x = rounds this holder held it at the end of the buy phase; n = the team's "
        "rounds on that side."
    )
    by_buy: dict[BuyKind, Rate] = Field(
        description="Per buy: x = rounds this holder held it; n = the team's rounds with that buy."
    )
    won_with: Rate = Field(description="x = rounds won; n = rounds this holder held it.")
    won_without: Rate = Field(
        description="x = rounds won; n = the team's rounds this holder did not hold it."
    )
    opening_duels: Rate = Field(
        description="x = first kills of the round made by this holder; n = rounds whose first "
        "kill this holder made or took (any weapon)."
    )


class AgentHold(HolderBlock):
    """One agent's players holding the weapon."""

    agent: str = Field(description="Agent name, lower case: the `agent` filter value.")


class PlayerHold(HolderBlock):
    """One named player holding the weapon."""

    player: str = Field(
        description="Player handle, a player of /players: the `player` filter value."
    )


class WeaponHeld(Out):
    """How often the team held one weapon, both sides together, under the same filters."""

    weapon: Weapon = Field(description="The weapon, as `weapon` takes it.")
    held: Rate = Field(
        description="x = rounds a player held it at the end of the buy phase; n = the team's "
        "rounds. Hidden when either side is hidden: never a count over one side alone."
    )


class OperatorOut(Scoped):
    """The team's Operator in the window: how often, on which buys, who holds it, and duels."""

    hold: BySide = Field(
        description="x = rounds where a player held an Operator at the end of the buy phase; "
        "n = the team's rounds on that side."
    )
    by_buy: dict[BuyKind, Rate] = Field(
        description="Per buy: x = rounds with an Operator held; n = the team's rounds with that "
        "buy."
    )
    main_holder: str | None = Field(
        description="Handle of the player who held it in most rounds (ties by handle); null when "
        "nobody did or the player has too few maps to be named."
    )
    changes_hands: Rate | None = Field(
        description="x = maps where more than one player held it; n = maps where anyone did. "
        "0/0 under 2 maps. Null with `agent` or `player`: not counted per holder."
    )
    pickups: Rate | None = Field(
        description="x = rounds where a player who held no Operator at the end of the buy phase "
        "killed with one (picked up mid-round); n = rounds where the team killed with an Operator. "
        "Null with `agent` or `player`."
    )
    pickups_precise: Rate | None = Field(
        description="x = those pickup rounds where every such kill has the killer's position and a "
        "round clock; n = pickup rounds. The kill is the first sign of the pickup, so the time and "
        "spot are an upper bound and the kill's, not the pickup's. Null with `agent` or "
        "`player`."
    )
    won_with: Rate = Field(description="x = rounds won; n = rounds with an Operator held.")
    won_without: Rate = Field(description="x = rounds won; n = rounds without one.")
    opening_duels: Rate = Field(
        description="x = first kills of the round made by a holder; n = rounds whose first kill "
        "a holder made or took (any weapon)."
    )
    league_opening_duels: Rate = Field(description="The same over every other team in the window.")
    by_map: list[MapHold] = Field(
        description="Per map, most rounds first (ties by map). Empty with `agent` or `player`."
    )
    by_agent: list[AgentHold] = Field(
        default=[],
        description="Who holds it, by agent, each with the whole page counted for that agent: "
        "most rounds first (ties by agent). With a map: on that map alone. Operator, Outlaw and "
        "Judge only; empty for the Marshal and Odin (too few rounds). With `agent`: that agent "
        "alone.",
    )
    by_player: list[PlayerHold] = Field(
        default=[],
        description="The same by named player (a player of /players, held on 2+ maps): most "
        "rounds first (ties by handle). Operator, Outlaw and Judge only. With `player`: that "
        "player alone.",
    )
    weapons: list[WeaponHeld] = Field(
        default=[],
        description="Every weapon's held rounds under the same window, map and opponent, in "
        "`Weapon` order: grey a weapon switch from one answer.",
    )
