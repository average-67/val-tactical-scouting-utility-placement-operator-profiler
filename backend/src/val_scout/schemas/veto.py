from pydantic import Field

from val_scout.core.numbers.evidence import Share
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


class VetoSide(Out):
    """The starting side of one map, chosen by the team that did not pick it."""

    map: str = Field(description="Map name.")
    chosen: Share = Field(
        description="count = times the team chose attack on the opponent's pick; total = the "
        "opponent's picks of the map it chose the side of."
    )
    given: Share = Field(
        description="count = times the team started on attack on its own pick, as the opponent "
        "chose; total = its own picks of the map."
    )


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
    sides: list[VetoSide] = Field(
        default_factory=list,
        description="Per map picked in the team's series, which side it started on: a record. "
        "Most picks first, by name.",
    )
    pool: list[str] = Field(
        default_factory=list,
        description="The maps of the team's latest vetoed series in the window: the active map "
        "pool the plan names its maps from, by name.",
    )


class MapForm(Out):
    """What a team's last series and maps say about one map of the pool."""

    first_ban: float = Field(
        description="Over its last 10 vetoed series, the sum of 1 for the newest, 1/2 for the "
        "one before, 1/3 and so on, of those where this was its first ban."
    )
    pick: float = Field(description="The same sum over the series where it picked the map.")
    league_first_ban: int = Field(
        description="First bans of the map by all teams in the last 10 vetoed series: breaks ties."
    )
    league_pick: int = Field(description="The same for picks.")
    played: int = Field(description="Maps of its last 30 played on it.")


class VetoForm(Out):
    """A team's form per map of the pool, for the veto plan. Not served."""

    series: int = Field(description="Its earlier series with a recorded veto.")
    maps: dict[str, MapForm] = Field(description="By map name, the maps in rotation.")


class VetoStep(Out):
    """One step of the suggested order, from what the teams did before."""

    step: int = Field(description="Place in the order, from 1.")
    who: VetoWho = Field(description="team, opponent, or both (the decider: left over).")
    action: VetoAction = Field(description="ban, pick or decider.")
    map: str = Field(
        description="The most likely map, not named in an earlier step: the first of `shown`."
    )
    shown: list[str] = Field(
        description="Up to three maps for the step, most likely first. A ban or pick: the map "
        "the team banned first or picked most often, the newest series counting most. The decider: "
        "the maps both teams played most. The test of the first name and of all three is in "
        "/api/accuracy."
    )
    rate: Share | None = Field(
        default=None,
        description="What that team did with `map` before, not the chance of the step: count = "
        "series of the window with that first ban or pick (decider: the series it was left over, "
        "counted for the one team with the most), 0 when it never did; total = that team's vetoed "
        "series. Null: no recorded veto in the window.",
    )


class MapReadiness(Out):
    """How often the team's sheet lines on one map held in later series."""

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
    pool: list[str] = Field(
        default=[],
        description="The maps in rotation, by name: those of the league's latest veto. The steps "
        "name no other map. Empty when no veto was recorded at all.",
    )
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
        "no veto was recorded at all or no map is left."
    )
    readiness: list[MapReadiness] = Field(
        default=[],
        description="The team's sheet lines per map of the plan's pool (else per reviewed map), "
        "most lines first (ties by name): history, no claim. Empty without a review.",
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
