from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side, Stance
from val_scout.schemas.maps import MapLayer
from val_scout.schemas.window import Windowed


class WindowCell(Out):
    """One minimap cell where a defense holder stood in a time window."""

    cell: int = Field(description="Minimap cell: row * grid + col, as in `layer`.")
    callout: str = Field(
        description="The nearest named place of the map, or its area when none is near."
    )
    rounds: Share = Field(
        description="count = defense rounds with a holder in the cell in the window; total = the "
        "team's defense rounds on the map."
    )


class TimingWindow(Out):
    """Where the team's defense Operator stands in one time window of the round."""

    start_s: int = Field(description="Window start, seconds after the buy phase.")
    end_s: int = Field(description="Window end, seconds after the buy phase.")
    stance: Stance = Field(
        description="forward: in more than half of `rate.total` a holder stood past the nearest "
        "plant site toward the attackers (by 5% of the spawn-to-spawn distance); held_back: "
        "otherwise; none: no holder position, or the map's spawns or sites are unknown."
    )
    rate: Share = Field(
        description="count = defense rounds with a holder forward in the window; total = defense "
        "rounds "
        "with a holder position in it."
    )
    cells: list[WindowCell] = Field(
        description="The cells holders stood in most often in the window, most rounds first (at "
        "most 5); empty for a weapon without a layer and in `league`."
    )
    no_operator_alive: Share = Field(
        description="count = defense rounds with no holder position in the window; total = the "
        "team's defense rounds on the map; 0 of 0 in `league`."
    )


class KillAngle(Out):
    """One way the team's Operator killed on the map: from a killer cell to a victim cell."""

    side: Side = Field(description="The side the team was on.")
    from_cell: int = Field(
        description="Minimap cell the killer stood in: row * grid + col, as in `layer`."
    )
    to_cell: int = Field(description="Cell the victim stood in, counted the same way.")
    kills: Share = Field(
        description="count = the team's Operator kills from `from_cell` to `to_cell`; total = all "
        "its Operator kills on the map and side (both ends on the minimap)."
    )
    series: int = Field(description="Series the kills on this angle come from.")


class SightLine(Out):
    """Where the team's holder looks from one spot: the cone its kills from there were made in."""

    side: Side = Field(description="The side the team was on.")
    cell: int = Field(
        description="Minimap cell the holder stood in: row * grid + col on the `layer` grid "
        "(the cell of the middle of the spot's kills)."
    )
    callout: str = Field(
        description="The nearest named place of the map to `cell`, or its area when none is near."
    )
    bearing: int = Field(
        description="Mean direction of fire on the minimap image, degrees: 0 = right, 90 = down."
    )
    spread: int = Field(
        description="Degrees each side of `bearing` that hold 80% of the spot's kills (8 to 60)."
    )
    reach: float = Field(
        description="Median killer-to-victim distance, a share of the minimap's width (0.5 "
        "at most)."
    )
    kills: Share = Field(
        description="count = the team's kills with the weapon from the spot (a cell of a tenth of "
        "the map); total = all its kills with the weapon on the map and side."
    )
    series: int = Field(description="Series the kills from the spot come from.")
    agent: str = Field(
        description="The agent most of the spot's kills were made on; empty if none."
    )


class OperatorTimingOut(Windowed):
    """The team's Operator holders on one map in the window: stance by time and where they stand."""

    windows: list[TimingWindow] = Field(description="0-20, 20-40, 40-60 and 60-100 s, in order.")
    league: list[TimingWindow] = Field(
        description="The same four windows over every other team in the same window and map: the "
        "league curve to read the team's stance against: a count."
    )
    layer: MapLayer = Field(
        description='Holder positions (one a second per holder, first 100 s): columns "cell", '
        '"side" (index into names.side), "count"; every cell with a count is listed.'
    )
    kills: MapLayer = Field(
        description='Where the holders stood when they killed with the weapon: columns "cell", '
        '"side" (index into names.side), "count" (kills); every cell with a kill is listed. Empty '
        "for a weapon without a holder layer."
    )
    sight_lines: list[SightLine] = Field(
        description="Per side, the team's 6 spots with most kills with the weapon (3+ kills from "
        "2+ series), most kills first: where the holder looks from each, as a cone. Empty for a "
        "weapon without a holder layer."
    )
    angles: list[KillAngle] = Field(
        description="Per side, the team's 8 most frequent Operator kill angles (3+ kills from 2+ "
        "series), most kills first; cells only. Empty for any other weapon. A history of the "
        "kills; `/accuracy` operator_kill_angle tests whether the top angle is used again in the "
        "next event."
    )
    angle_grid: int = Field(
        default=10, description="Cells per side of the grid `angles` cells are counted on."
    )
