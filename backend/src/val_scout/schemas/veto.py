from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.common import Suggestion
from val_scout.schemas.enums import VetoAction, VetoWho
from val_scout.schemas.window import Windowed


class VetoMap(Out):
    """How often the team bans and picks one map."""

    map: str = Field(description="Map name.")
    bans: Share = Field(
        description="count = series where the team banned it; total = its vetoed series."
    )
    picks: Share = Field(
        description="count = series where the team picked it; total = the same series."
    )
    first_bans: Share = Field(description="count = series where it was the team's first ban.")
    decider: Share = Field(
        description="count = series where it was left as the decider; total = the same series."
    )


class VetoBoard(Out):
    """How often one map ended up picked or left in the team's series: a record, display only."""

    map: str = Field(description="Map name.")
    picked: Share = Field(
        description="count = series where either team picked it; total = series with a decider "
        "(the veto ran to the end)."
    )
    left: Share = Field(
        description="count = series where it was left over as the decider after both teams' "
        "bans and picks; total = the same series."
    )


class VetoFollow(Out):
    """How often the team picks one map once another is out: history, not tested."""

    gone: str = Field(description="The map out of the pool before the team's first pick.")
    then: str = Field(description="The map the team then picked.")
    rate: Share = Field(
        description="count = series with that pick; total = series where `gone` was out first "
        "(4+), "
        "x 2+ and above the map's plain pick share."
    )


class VetoUsual(Suggestion):
    """What the team most often did before: `subject` is the map, `action` ban (its most common
    first ban) or pick (its most common pick other than that map)."""


class VetoOut(Windowed):
    """The team's map bans and picks in the window, from the recorded veto steps."""

    maps: list[VetoMap] = Field(
        description="Maps the team banned, picked or saw left as the decider, most banned "
        "first, then most picked, most often the decider, by name."
    )
    board: list[VetoBoard] = Field(
        default_factory=list,
        description="Per map of the team's series, how often it was picked by either team and "
        "how often it was left over, after every ban was made: a record (too few games to "
        "test). Most picked first, then most left, by name. Empty without a finished veto.",
    )
    after: list[VetoFollow] = Field(
        description="Up to 5 'once X is out, they pick Y', strongest: a record."
    )
    usual: list[VetoUsual] = Field(
        description="From the shares above only: the first ban it made most often, then the pick "
        "it made most often other than that map; most series first, ties by map name: a record."
    )
    pool: list[str] = Field(
        default_factory=list,
        description="The maps of the team's latest vetoed series in the window: the active map "
        "pool the plan names its maps from, by name.",
    )


class VetoStep(Out):
    """One step of the suggested order, from what the teams did before."""

    step: int = Field(description="Place in the order, from 1.")
    who: VetoWho = Field(description="team, opponent, or both (the decider: left over).")
    action: VetoAction = Field(description="ban, pick or decider.")
    map: str | None = Field(
        default=None,
        description="The map the veto history points to, not used in an earlier step; null: no "
        "other map reached 2 series.",
    )
    rate: Share | None = Field(
        default=None,
        description="Null with `map`. count = series with that first ban or pick (decider: the "
        "series it was left over, counted for the one team with the most); total = that team's "
        "vetoed series.",
    )


class MapReadiness(Out):
    """How often the team's stored sheet lines on one map held in later series."""

    map: str = Field(description="Map name, one of the plan's pool.")
    lines_held: Share = Field(
        description="count = sheet lines on this map held in the series that followed; "
        "total = the lines on this map (see /review)."
    )


class VetoPlanOut(Out):
    """A suggested veto order for the team against the opponent, from what the teams did before."""

    team_window: str = Field(
        description="The window the team's veto was read in: its own meta window, else its latest "
        "season, or the `window` asked for. Every count/total of its steps is of that window."
    )
    opponent_window: str = Field(description="As `team_window`, for the opponent.")
    gone: list[str] = Field(
        default=[],
        description="The maps taken in the veto so far (`gone`), in the order given; no step "
        "names one.",
    )
    order: list[VetoStep] = Field(
        description="Best-of-three order with `team` banning first: its ban, the opponent's ban, "
        "its pick, the opponent's pick, then the map left for the decider. Sides and the forced "
        "second "
        "bans are not scored. The steps of the maps in `gone` are over and left out. Empty when "
        "neither team has enough vetoes."
    )
    readiness: list[MapReadiness] = Field(
        default=[],
        description="The team's sheet lines per map of the plan's pool (else per reviewed map), "
        "most lines first (ties by name): history, no claim. Empty without a stored review.",
    )


class ProtectOut(Windowed):
    """The maps of the team the opponents' first ban tends to take, in the window."""

    suggestions: list[Suggestion] = Field(
        description="Up to two rows, `why` best_win_rate (the team's best map by win rate over "
        "3+ maps) and most_played (its most played map over 5+ maps), both within the maps of "
        "its latest vetoed series; `subject` is the map, `action` ban. `rate`: count = series "
        "where the opponent's first ban was that map; total = the team's series with an "
        "opponent's first ban recorded. `league`: the same over every series without the team "
        "in the window (count = first bans of the map, total = first bans). Empty when no map has "
        "enough maps."
    )
