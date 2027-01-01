from pydantic import Field

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import HabitKey, Side
from val_scout.schemas.map.spots import Check
from val_scout.schemas.matchup.rating import WinEstimate
from val_scout.schemas.rounds.overview import MapRecord
from val_scout.schemas.window import Windowed


class OperatorSummary(Out):
    """How often the team holds the Operator, and who holds it most."""

    hold: Share | None = Field(
        description="count = rounds where a player held an Operator at the end of the buy phase; "
        "total = the team's rounds (both sides); null when the team has no rounds there."
    )
    main_holder: str | None = Field(
        description="Handle of the player who held it in most rounds of the window (ties by "
        "handle); null when nobody did."
    )


class MatchupSide(Out):
    """One team of the matchup: its maps and its Operator in the window."""

    maps: list[MapRecord] = Field(description="One per map, most played first (ties by name).")
    operator: OperatorSummary | None = Field(description="Null when the team has no rounds.")


class HabitDiff(Out):
    """One habit counted for both teams on all maps, side by side."""

    key: HabitKey = Field(description="The habit; what it counts: /api/accuracy.")
    side: Side | None = Field(description="The side it is counted on; null for both.")
    team: Share = Field(description="`team`'s count: rounds, or maps for comp.")
    opponent: Share = Field(description="`opponent`'s count, over the same kind of sample.")


class NearCast(Out):
    """One ability the opponent casts near a spot on attack: a way to clear it."""

    ability: str = Field(description="Ability name.")
    count: Share = Field(
        description="count = casts within 8 m of the spot on attack on the map, only 8 or more; "
        "total = all the opponent's casts of the ability on attack on the map."
    )


class Counter(Out):
    """One of `team`'s defense spots with `opponent`'s casts near it; a caster-position proxy."""

    map: str = Field(description="Map name; `spot_cell` is on its minimap frame.")
    spot_cell: int = Field(
        description="Cell of the spot's centre: row * grid + col (`/spots` grid) on the map "
        "minimap's 0..1 frame."
    )
    ability: str = Field(description="The ability `team` casts there.")
    clear_with: list[NearCast] = Field(
        description="What to clear the spot with: up to 3 abilities `opponent` cast 8+ times "
        "within 8 m of it on attack, ranked by its cast rate `count` (count/total, the share of "
        "its "
        "casts of the ability on the map that fall there), then by x, then by name; empty "
        "when none."
    )
    hit: Share = Field(
        description="count = `team`'s defense rounds with the ability cast within 3.5 m of the "
        "spot; "
        "total = their defense rounds on its agent. Only n >= 8."
    )
    check: Check | None = Field(
        default=None,
        description="Still holds? The spot's rate in the team's newest event against the older "
        "ones; null without both.",
    )


class CountersOut(Out):
    """Stored counters: a team's counter spots, or the ones an opponent cast near."""

    counters: list[Counter] = Field(description="Per map, most rounds first.")


class CellDiff(Out):
    """One minimap cell and side where either team casts utility on the map, both shares."""

    cell: int = Field(description="Cell: row * grid + col on the map's `/maps/utility` grid.")
    callout: str = Field(description="The nearest named place of the cell.")
    side: Side = Field(description="The side both teams played in these rounds.")
    team: Share = Field(
        description="`team`: count = rounds with a cast of any ability in the cell on the side; "
        "total = its rounds on that side of the map."
    )
    opponent: Share = Field(description="`opponent`, counted the same way.")


class MatchupOut(Windowed):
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
    difference: list[CellDiff] = Field(
        description="With `map`: the cells where either team casts, most rounds first (ties by "
        "cell); empty without `map` or when either team has no utility layer there. Shares of "
        "both teams, no verdict."
    )
    win: WinEstimate | None = Field(
        default=None,
        description="`team`'s chance of winning one map against `opponent` from both teams' map "
        "results; null when either has no rating yet.",
    )
