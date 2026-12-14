from pydantic import Field

from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped
from val_scout.schemas.enums import BuyKind, Weapon


class BySide(Out):
    """One rate per side."""

    attacker: Rate = Field(description="On attack.")
    defender: Rate = Field(description="On defense.")


class MapHold(Out):
    """How often the team holds the Operator on one map."""

    map: str = Field(description="Map name.")
    hold: Rate = Field(description="x = rounds with an Operator held; n = the team's rounds.")


class AgentHold(Out):
    """How much of the team's Operator rounds one agent's player held it."""

    agent: str = Field(description="Agent name, lower case.")
    held: Rate = Field(
        description="x = rounds an Operator was held by a player on this agent; n = rounds the "
        "team held one. Agents held on 2+ maps only; the rest is not listed."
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
        description="Likely holder, a handle. Operator and Outlaw: the player whose agent in his "
        "latest map of the window holds the weapon most league-wide, in games before the "
        "window's end (ties by handle); the other "
        "weapons: the player who held it in most rounds (ties by handle). Null when nobody held "
        "it or the player has too few maps to be named."
    )
    holder_evidence: Evidence | None = Field(
        default=None,
        description="Evidence behind `main_holder`: history (a count): held out, the agent rule "
        "only tied the team's earlier holder; null without a holder.",
    )
    holder_test: str | None = Field(
        default=None,
        description="Key of the test behind `holder_evidence` in /api/reference `tests[].key`; "
        "null when none was run.",
    )
    changes_hands: Rate = Field(
        description="x = maps where more than one player held it; n = maps where anyone did. "
        "0/0 under 2 maps."
    )
    pickups: Rate = Field(
        description="x = rounds where a player who held no Operator at the end of the buy phase "
        "killed with one (picked up mid-round); n = rounds where the team killed with an Operator."
    )
    pickups_precise: Rate = Field(
        description="x = those pickup rounds where every such kill has the killer's position and a "
        "round clock; n = pickup rounds. The kill is the first sign of the pickup, so the time and "
        "spot are an upper bound and the kill's, not the pickup's."
    )
    won_with: Rate = Field(description="x = rounds won; n = rounds with an Operator held.")
    won_without: Rate = Field(description="x = rounds won; n = rounds without one.")
    opening_duels: Rate = Field(
        description="x = first kills of the round made by a holder; n = rounds whose first kill "
        "a holder made or took (any weapon)."
    )
    league_opening_duels: Rate = Field(description="The same over every other team in the window.")
    by_map: list[MapHold] = Field(description="Per map, most rounds first (ties by map).")
    by_agent: list[AgentHold] = Field(
        default=[],
        description="Who holds it, by agent: most rounds first (ties by agent). With a map: on "
        "that map alone.",
    )
    weapons: list[WeaponHeld] = Field(
        default=[],
        description="Every weapon's held rounds under the same window, map and opponent, in "
        "`Weapon` order: grey a weapon switch from one answer.",
    )
