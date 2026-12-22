from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.core.weapons import WeaponTier
from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, Weapon
from val_scout.schemas.window import Windowed


class BySide(Out):
    """One rate per side."""

    attacker: Share = Field(description="On attack.")
    defender: Share = Field(description="On defense.")


class MapNumberHold(Out):
    """The Operator held in full buys on early and late maps of a series."""

    early: Share = Field(
        description="count = full-buy rounds with an Operator held on maps 1 and 2 of a series; "
        "total = the team's full-buy rounds on them."
    )
    late: Share = Field(description="The same on map 3 and later (the decider included).")


class MapHold(Out):
    """How often the team holds the Operator on one map."""

    map: str = Field(description="Map name.")
    hold: Share = Field(
        description="count = rounds with an Operator held; total = the team's rounds."
    )
    changes_hands: Share = Field(
        description="count = maps of this name where more than one player held it; total = maps "
        "of this name where anyone did: a record (a team's shift rate did not hold up as a "
        "forecast)."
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
    league: Share = Field(description="The same over the window's games the team did not play.")


class TierHold(Out):
    """How often the team bought one weapon tier (a primary weapon, end of the buy phase)."""

    tier: WeaponTier = Field(description="Weapon tier; a player with no primary counts as sidearm.")
    held: Share = Field(
        description="count = rounds where at least one player had this tier; total = the team's "
        "rounds."
    )
    won: Share = Field(
        description="count = rounds won; total = rounds where at least one player had this tier."
    )
    by_side: BySide = Field(
        description="count = rounds where at least one player had this tier; total = the team's "
        "rounds on that side."
    )
    league_held: Share = Field(
        description="`held` over the window's games on the map the team did not play."
    )


class LastHolder(Out):
    """Who held the weapon on one agent the last time the team did."""

    agent: str = Field(description="Agent name, lower case: the `agent` filter value.")
    player: str | None = Field(
        description="Handle of the player with most rounds on that agent on the team's latest map "
        "where an agent's player held the weapon; null when he has no handle."
    )
    maps: Share = Field(
        description="count = maps on which a player on this agent held the weapon; total = the "
        "team's maps."
    )
    last_map_holder: bool = Field(
        description="True when that latest map is the team's latest map with any holder."
    )


class AgentOperatorRank(Out):
    """The league's Operator rounds on one agent, per map the agent was in a lineup."""

    agent: str = Field(description="Agent name, lower case.")
    rounds: int = Field(description="Rounds a player on this agent held the weapon, every team.")
    maps: int = Field(
        description="Team maps with a holder where this agent was in the lineup, every team."
    )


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
    league_opening_duels: Share = Field(
        description="The same over the window's games the team did not play."
    )
    gun_buys: BySide | None = Field(
        description="count = rounds where a player held the weapon in a half or full buy; total "
        "= the team's rounds on that side. Null with `agent` or `player`."
    )
    league_hold: BySide = Field(
        description="`hold` over the window's games on the map the team did not play."
    )
    league_gun_buys: BySide = Field(
        description="`gun_buys` over the window's games on the map the team did not play."
    )
    league_won_with: Share = Field(description="`won_with` over the games the team did not play.")
    league_won_without: Share = Field(
        description="`won_without` over the games the team did not play."
    )
    by_map_number: MapNumberHold | None = Field(
        default=None,
        description="Full-buy Operator holds on maps 1-2 against map 3 and later. A record, not "
        "a forecast. Null with `agent` or `player`: not counted per holder.",
    )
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
    tiers: list[TierHold] = Field(
        default=[],
        description="The weapon tiers the team bought, most rounds first (ties by tier): a record "
        "of the loadouts at the end of the buy phase. Operator answers only; empty with `agent` "
        "or `player` or for another weapon.",
    )
    last_holder: list[LastHolder] = Field(
        default=[],
        description="Per agent, the player who held the weapon on it most recently: a record, "
        "not a forecast. Most maps first (ties by agent). Operator, Outlaw and Judge only; with "
        "`agent`: that agent alone; empty with `player`.",
    )
    holder_agents: list[AgentOperatorRank] = Field(
        default=[],
        description="At agent select: the player on the highest listed agent in this map's lineup "
        "holds the Operator most. Agents by `rounds` per `maps` over every team in the window "
        "and all maps, highest first (ties by agent). Operator answers only. The tested rule "
        "(`operator_holder_at_agent_select` in /accuracy).",
    )
