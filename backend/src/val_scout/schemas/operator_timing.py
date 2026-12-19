from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side, Stance
from val_scout.schemas.maps import MapLayer
from val_scout.schemas.scope import Scoped


class TimingWindow(Out):
    """Where the team's defense Operator stands in one time window of the round."""

    start_s: int = Field(description="Window start, seconds after the buy phase.")
    end_s: int = Field(description="Window end, seconds after the buy phase.")
    stance: Stance = Field(
        description="forward: in more than half of `rate.n` a holder stood past the nearest "
        "plant site toward the attackers (by 5% of the spawn-to-spawn distance); held_back: "
        "otherwise; none: no holder position, or the map's spawns or sites are unknown."
    )
    rate: Rate = Field(
        description="x = defense rounds with a holder forward in the window; n = defense rounds "
        "with a holder position in it."
    )


class KillLine(Out):
    """A repeated kill line: where the holder stood and where the victim fell."""

    from_cell: int = Field(description="Cell the holder shot from, as in `layer`.")
    to_cell: int = Field(description="Cell the victim fell in, as in `layer`.")
    side: Side = Field(description="The holder's side in those rounds.")
    kills: int = Field(description="Kills along the line.")
    rounds: int = Field(description="Rounds those kills came from; never under 2.")


class OperatorTimingOut(Scoped, Claimed):
    """The team's Operator holders on one map in the window: stance by time and where they stand."""

    windows: list[TimingWindow] = Field(description="0-20, 20-40, 40-60 and 60-100 s, in order.")
    league: list[TimingWindow] = Field(
        description="The same four windows over every other team in the same window and map: the "
        "league curve to read the team's stance against: a count, no test."
    )
    layer: MapLayer = Field(
        description='Holder positions (one a second per holder, first 100 s): columns "cell", '
        '"side" (index into names.side), "count"; every cell with a count is listed.'
    )
    lines: list[KillLine] = Field(
        default_factory=list,
        description="The weapon's kills of the team as lines from the holder's cell to the "
        "victim's, same cells as `layer`: only lines with 2 or more kills from 2 or more rounds, "
        "the 12 with most kills per side.",
    )
