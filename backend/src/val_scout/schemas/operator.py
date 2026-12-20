from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, Weapon
from val_scout.schemas.window import Windowed


class BySide(Out):
    """One rate per side."""

    attacker: Share = Field(description="On attack.")
    defender: Share = Field(description="On defense.")


class MapHold(Out):
    """How often the team holds the Operator on one map."""

    map: str = Field(description="Map name.")
    hold: Share = Field(
        description="count = rounds with an Operator held; total = the team's rounds."
    )


class HolderBlock(Out):
    """The whole Operator page counted for one holder: the rows a `player` or `agent` cut keeps."""

    held: Share = Field(
        description="count = rounds a player of this holder held the weapon; total = rounds the "
        "team held "
        "one."
    )
    maps: Share = Field(
        description="count = maps on which a player of this holder held the weapon; total = the "
        "team's "
        "maps."
    )
    hold: BySide = Field(
        description="count = rounds this holder held it at the end of the buy phase; total = the "
        "team's "
        "rounds on that side."
    )
    won_with: Share = Field(description="count = rounds won; total = rounds this holder held it.")
    won_without: Share = Field(
        description="count = rounds won; total = the team's rounds this holder did not hold it."
    )
    opening_duels: Share = Field(
        description="count = first kills of the round made by this holder; total = rounds whose "
        "first "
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
    held: Share = Field(
        description="count = rounds a player held it at the end of the buy phase; total = the "
        "team's "
        "rounds."
    )
    league: Share = Field(description="The same over every other team in the window.")


class OperatorOut(Windowed):
    """The team's Operator in the window: how often, on which buys, who holds it, and duels."""

    hold: BySide = Field(
        description="count = rounds where a player held an Operator at the end of the buy phase; "
        "total = the team's rounds on that side."
    )
    by_buy: dict[BuyKind, Share] = Field(
        description="Per buy: count = rounds with an Operator held; total = the team's rounds "
        "with that buy. Empty with `agent` or `player`: not counted per holder."
    )
    main_holder: str | None = Field(
        description="Handle of the player who held it in most rounds (ties by handle); null when "
        "nobody did or the player has too few maps to be named."
    )
    changes_hands: Share | None = Field(
        description="count = maps where more than one player held it; total = maps where anyone "
        "did. "
        "0/0 without a map. Null with `agent` or `player`: not counted per holder."
    )
    pickups: Share | None = Field(
        description="count = rounds where a player who held no Operator at the end of the buy "
        "phase "
        "killed with one (picked up mid-round); total = rounds where the team killed with an "
        "Operator. "
        "Null with `agent` or `player`."
    )
    won_with: Share = Field(description="count = rounds won; total = rounds with an Operator held.")
    won_without: Share = Field(description="count = rounds won; total = rounds without one.")
    opening_duels: Share = Field(
        description="count = first kills of the round made by a holder; total = rounds whose "
        "first kill "
        "a holder made or took (any weapon)."
    )
    league_opening_duels: Share = Field(description="The same over every other team in the window.")
    gun_buys: BySide | None = Field(
        description="count = rounds where a player held the weapon in a half or full buy; total "
        "= the team's rounds on that side. Null with `agent` or `player`."
    )
    league_hold: BySide = Field(description="`hold` over every other team in the window and map.")
    league_gun_buys: BySide = Field(
        description="`gun_buys` over every other team in the window and map."
    )
    league_won_with: Share = Field(description="`won_with` over every other team.")
    league_won_without: Share = Field(description="`won_without` over every other team.")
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
        description="The same by named player (a player of /players): most "
        "rounds first (ties by handle). Operator, Outlaw and Judge only. With `player`: that "
        "player alone.",
    )
    weapons: list[WeaponHeld] = Field(
        default=[],
        description="Every weapon's held rounds under the same window, map and opponent, in "
        "`Weapon` order: grey a weapon switch from one answer.",
    )
