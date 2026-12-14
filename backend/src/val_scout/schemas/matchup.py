from pydantic import Field

from val_scout.core.evidence import Claimed, Evidence, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped
from val_scout.schemas.enums import HabitKey, Side
from val_scout.schemas.overview import MapRecord


class OperatorSummary(Out):
    """How often the team holds the Operator, and who holds it most."""

    hold: Rate | None = Field(
        description="x = rounds where a player held an Operator at the end of the buy phase; "
        "n = the team's rounds (both sides); null when the team has no rounds there."
    )
    main_holder: str | None = Field(
        description="Likely holder, a handle: the same rule as `main_holder` of /operator; null "
        "when there is none."
    )
    holder_evidence: Evidence | None = Field(
        default=None, description="Evidence behind `main_holder`; null without a holder."
    )
    holder_test: str | None = Field(
        default=None, description="Key in /api/reference `tests[].key`; null when none was run."
    )


class MatchupSide(Out):
    """One team of the matchup: its maps and its Operator in the window."""

    maps: list[MapRecord] = Field(description="One per map, most played first (ties by name).")
    operator: OperatorSummary | None = Field(description="Null when the team has no rounds.")


class HabitDiff(Claimed):
    """One habit counted for both teams on all maps, side by side."""

    key: HabitKey = Field(description="The habit; what it counts: /api/reference.")
    side: Side | None = Field(description="The side it is counted on; null for both.")
    team: Rate = Field(description="`team`'s count, in the unit given.")
    opponent: Rate = Field(description="`opponent`'s count, in the same unit.")


class NearCast(Out):
    """One ability the opponent cast near a spot on attack."""

    ability: str = Field(description="Ability name.")
    count: Rate = Field(
        description="x = casts within 8 m of the spot on attack on the map, only 8 or more; "
        "n = all the opponent's casts of the ability on attack on the map."
    )


class Counter(Claimed):
    """One of `team`'s defense spots with `opponent`'s casts near it; a caster-position proxy."""

    map: str = Field(description="Map name; `spot_cell` is on its minimap frame.")
    spot_cell: int = Field(
        description="Cell of the spot's centre: row * grid + col (`/spots` grid) on the map "
        "minimap's 0..1 frame."
    )
    ability: str = Field(description="The ability `team` casts there.")
    near: list[NearCast] = Field(
        description="Up to 3 abilities `opponent` cast 8+ times within 8 m of it on attack, "
        "most first (ties by name); empty when none."
    )
    hit: Rate = Field(
        description="x = `team`'s defense rounds with the ability cast within 3.5 m of the spot; "
        "n = their defense rounds on its agent. Only n >= 8."
    )


class CountersOut(Out):
    """Stored counters: a team's counter spots, or the ones an opponent cast near."""

    counters: list[Counter] = Field(description="Per map, most rounds first.")


class MatchupOut(Scoped):
    """One team against the next opponent in the window: maps, habits, Operator, counters."""

    team: MatchupSide = Field(description="The team scouted.")
    opponent: MatchupSide = Field(description="The opponent (usually our own team).")
    habits: list[HabitDiff] = Field(
        description="pace, trade and operator per side; post_plant and spacing (attack); pistol."
    )
    counters: list[Counter] = Field(
        description="Per map of `team`, its 3 most used defense spots with n >= 8 (most rounds "
        "first, ties by cell and ability)."
    )
