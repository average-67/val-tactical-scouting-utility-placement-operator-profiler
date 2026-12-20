from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho


class ReplayStep(Out):
    """One step of the veto: the plan's call against what was played."""

    step: int = Field(
        description="Place among the plan's steps: team ban, opponent ban, team pick, opponent "
        "pick, decider (1-5)."
    )
    who: VetoWho = Field(description="The team that acts, `team` being the one asked for.")
    kind: VetoAction = Field(description="ban (the first ban), pick or decider.")
    shown: list[str] = Field(
        description="The map the plan named before the series, from the two teams' earlier "
        "series only; empty when it named none."
    )
    played: list[str] = Field(description="The map or maps that were played in this slot.")
    verdict: VetoVerdict = Field(
        description="habit: a first ban in the meta window (tested to repeat); history: what "
        "they did before; too_few: the plan named no map."
    )
    hit: bool | None = Field(
        description="True when `shown` holds a map among `played`; null when the plan named no map."
    )
    running: Share = Field(
        description="count = steps hit so far in the series, this step included; total = steps "
        "with a "
        "named map so far."
    )


class ReplayOut(Out):
    """A series' veto replayed against the plan."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    date: str = Field(description="Date of the series, YYYY-MM-DD.")
    opponent: str = Field(description="The opponent's team slug.")
    hit: Share = Field(
        description="count = steps hit; total = steps with a named map, over the series; the last "
        "`running`."
    )
    steps: list[ReplayStep] = Field(description="The plan's steps in order.")


class ReplayEntry(Out):
    """A series with a replay, in the index."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    date: str = Field(description="Date of the series, YYYY-MM-DD.")
    opponent: str = Field(description="The opponent's team slug.")
    hit: Share = Field(
        description="count = steps hit; total = steps with a named map, over the series."
    )


class ReplayIndexOut(Out):
    """The team's series that can be replayed, newest first."""

    matches: list[ReplayEntry] = Field(description="Newest first (ties by key).")


class StoredReplay(Out):
    """The replays of one team as stored. Not served."""

    series: list[ReplayOut] = Field(description="Every replayable series of the team.")
