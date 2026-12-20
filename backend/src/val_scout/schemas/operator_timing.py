from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import Stance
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
