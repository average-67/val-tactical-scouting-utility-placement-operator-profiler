from pydantic import Field

from val_scout.core.evidence import HISTORY_NOTE, Claimed, Evidence, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped
from val_scout.schemas.enums import VetoAction, VetoWho


class VetoMap(Out):
    """How often the team bans and picks one map."""

    map: str = Field(description="Map name.")
    bans: Rate = Field(description="x = series where the team banned it; n = its vetoed series.")
    picks: Rate = Field(description="x = series where the team picked it; n = the same series.")
    first_bans: Rate = Field(description="x = series where it was the team's first ban.")
    decider: Rate = Field(
        description="x = series where it was left as the decider; n = the same series. "
        "x may be hidden by the one-series remainder rule."
    )


class VetoFollow(Claimed):
    """How often the team picks one map once another is out: history, not tested."""

    gone: str = Field(description="The map out of the pool before the team's first pick.")
    then: str = Field(description="The map the team then picked.")
    rate: Rate = Field(
        description="x = series with that pick; n = series where `gone` was out first (4+), "
        "x 2+ and above the map's plain pick share."
    )


class VetoUsual(Claimed):
    """What the team most often did before."""

    action: VetoAction = Field(
        description="ban: the map it most often banned first; pick: the map it most often picked "
        "(other than that ban)."
    )
    map: str = Field(description="The map; on a tie in count, the first by name.")
    rate: Rate = Field(
        description="x = series with that first ban or that pick; n = the team's vetoed series; "
        "x is 2+ or there is no entry."
    )


class VetoOut(Scoped):
    """The team's map bans and picks in the window, from the recorded veto steps."""

    maps: list[VetoMap] = Field(
        description="Maps the team banned, picked or saw left as the decider, most banned "
        "first, then most picked, most often the decider, by name."
    )
    after: list[VetoFollow] = Field(
        description=f"Up to 5 'once X is out, they pick Y', strongest. {HISTORY_NOTE}"
    )
    usual: list[VetoUsual] = Field(
        description="From the shares above only: the first ban it made most often, then the pick "
        "it made most often other than that map; most series first, ties by map name. "
        f"{HISTORY_NOTE} Only the return of a first ban within an event was tested, the pick not."
    )
    thin: bool = Field(
        description="True: no first ban or pick reached 2 series, so `usual` is empty."
    )
    pool: list[str] = Field(
        default_factory=list,
        description="The maps of the team's latest vetoed series in the window: the active map "
        "pool the plan names its maps from, by name.",
    )


class VetoStep(Claimed):
    """One step of the suggested order, from what the teams did before."""

    step: int = Field(description="Place in the order, from 1.")
    who: VetoWho = Field(description="team, opponent, or both (the decider: left over).")
    action: VetoAction = Field(description="ban, pick or decider.")
    map: str | None = Field(
        default=None,
        description="The map the veto history points to, not used in an earlier step; null: no "
        "other map reached 2 series; `evidence` is then history.",
    )
    rate: Rate | None = Field(
        default=None,
        description="Null with `map`. x = series with that first ban or pick (decider: the "
        "series it was left over, counted for the one team with the most); n = that team's "
        "vetoed series.",
    )


class VetoPlanOut(Out):
    """A suggested veto order for the team against the opponent, history first."""

    team_evidence: Evidence | None = Field(
        description="Follows the first-ban step: repeats for a first ban in the meta window, "
        "else history; null: no stored veto, no step for that team."
    )
    team_test: str | None = Field(description="The test key behind `team_evidence`, as `test`.")
    opponent_evidence: Evidence | None = Field(description="As `team_evidence`, for the opponent.")
    opponent_test: str | None = Field(description="As `team_test`, for the opponent.")
    team_window: str = Field(
        description="The window the team's veto was read in: its own meta window, else its latest "
        "season, or the `window` asked for. Every x/n of its steps is of that window."
    )
    opponent_window: str = Field(description="As `team_window`, for the opponent.")
    order: list[VetoStep] = Field(
        description="Best-of-three order with `team` banning first: its ban, the opponent's ban, "
        "its pick, the opponent's pick, then the likely decider. Sides and the forced second "
        "bans are not scored. Empty when neither team has enough vetoes."
    )
