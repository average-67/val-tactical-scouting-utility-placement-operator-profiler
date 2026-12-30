from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.common import LastTime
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
        description="Up to three maps called from the two teams' earlier series, most likely "
        "first, among the maps still open after the real bans and picks before this step; empty "
        "only when no earlier veto was recorded."
    )
    played: list[str] = Field(description="The map or maps that were played in this slot.")
    verdict: VetoVerdict = Field(
        description="habit: the team that acts has an earlier recorded veto; too_few: it has "
        "none, so the call rests on the maps it plays and the league's vetoes."
    )
    hit: bool | None = Field(
        description="True when the first map of `shown` is among `played`; null when none was "
        "named. A later name of `shown` that was played is not a hit."
    )
    running: Share = Field(
        description="count = steps hit so far in the series, this step included; total = steps "
        "with a "
        "named map so far."
    )


class ReplayAgent(Out):
    """One player's agent on a map: our call against what was played."""

    player: str = Field(description="Player handle.")
    shown: list[str] = Field(
        description="Up to three agents called from the days before the series, among those the "
        "players listed before this one had not taken: the one of the team's last five on the "
        "map, then what the player has played most."
    )
    played: str = Field(description="The agent the player took.")
    hit: bool = Field(description="True when the first agent of `shown` was played.")


class ReplayMap(Out):
    """The team's five agents on one map of the series, called player by player."""

    game_number: int = Field(description="Place in the series, 1-5; 0 when the data has none.")
    map: str = Field(description="Map name.")
    agents: list[ReplayAgent] = Field(description="The five players, by name.")
    last: LastTime | None = Field(
        default=None, description="The team's last time on the map before this one."
    )


class ReplayOut(Out):
    """A series' veto and line-ups replayed against our calls."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    date: str = Field(description="Date of the series, YYYY-MM-DD.")
    opponent: str = Field(description="The opponent's team slug.")
    hit: Share = Field(
        description="count = steps hit; total = steps with a named map, over the series; the last "
        "`running`. The agents are not in it."
    )
    steps: list[ReplayStep] = Field(
        description="The plan's steps in order; empty when the series has no recorded veto."
    )
    maps: list[ReplayMap] = Field(
        default=[],
        description="The agents of the team asked for on each map, in play order; only maps with "
        "a full line-up that the team had played before.",
    )


class StoredReplay(Out):
    """The replays of one team as stored. Not served."""

    series: list[ReplayOut] = Field(description="Every replayable series of the team.")
