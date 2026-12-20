from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side


class ReviewLine(Out):
    """One line of the sheet before a series, checked on one map the series played."""

    map: str = Field(description="Map name; `cell` is on its minimap frame.")
    side: Side = Field(description="The side the line is on.")
    ability: str = Field(description="The ability cast.")
    cell: int = Field(
        description="Cell of the line's 6 m square: row * grid + col on the map's minimap frame."
    )
    callout: str | None = Field(
        description="Plain place name: the nearest named place of the map within 4 cells of "
        "`cell`, else the area name; null only on a map without names."
    )
    history: Share = Field(
        description="Before the series: count = rounds with the ability cast in the square; "
        "total = the "
        "team's rounds on the side on the map."
    )
    held: bool = Field(
        description="True when the ability was cast in the square in at least one round of the "
        "map, as lenient as the test."
    )
    league: Share = Field(
        description="count = other teams' earlier maps on the map and side with a cast in the "
        "square; total = those maps; the guess a line is judged against."
    )


class ReviewOut(Out):
    """A series' sheet lines scored on the maps it played."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    date: str = Field(description="Date of the series, YYYY-MM-DD.")
    opponent: str = Field(description="The opponent's team slug.")
    held: Share = Field(
        description="count = lines held; total = lines (one per map and side the line was on); the "
        "league's guess for the same lines is `league`."
    )
    league: Share = Field(
        description="count = lines the league's rates would have held, rounded; total = the same "
        "lines."
    )
    lines: list[ReviewLine] = Field(description="By map, side and rounds, most rounds first.")


class ReviewEntry(Out):
    """A series with a review, in the index."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    date: str = Field(description="Date of the series, YYYY-MM-DD.")
    opponent: str = Field(description="The opponent's team slug.")
    held: Share = Field(description="Lines held, count of total, over the series.")
    league: Share = Field(description="The league's guess for the same lines.")


class ReviewIndexOut(Out):
    """The team's series that have lines to review, newest first."""

    matches: list[ReviewEntry] = Field(description="Newest first (ties by key).")


class StoredReview(Out):
    """The reviews of one team as stored. Not served."""

    series: list[ReviewOut] = Field(description="Every reviewable series of the team.")
