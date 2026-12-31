from typing import TYPE_CHECKING

from val_scout.core.rules import (
    HOLDER_AGENT_TEST,
    LIGHT_RECENT_TEST,
    OPERATOR_WINDOWS_TEST,
    OUTLAW_HOLDER_AGENT_TEST,
    SPOTS_OWN_ACROSS_TEST,
    SPOTS_STANDARD_ACROSS_TEST,
    UTILITY_EARLY_5_TEST,
)
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.habits import across_events, recent
from val_scout.evaluate.players import holder
from val_scout.schemas.checks.evaluation import RepeatNote
from val_scout.schemas.enums import Weapon

if TYPE_CHECKING:
    from val_scout.dao.store import Store

LABELS = {
    LIGHT_RECENT_TEST: "light buy after a lost pistol: the team's last 3 series blended (10 rounds "
    "of its shrunk rate) against its shrunk rate, series by series, Brier skill over rounds",
    OPERATOR_WINDOWS_TEST: "Operator on defense, forward or held back in each 20 s window: the "
    "team's rate on the map shrunk with 100 rounds against the league's, forecast event by event, "
    f"Brier skill over rounds (team, map and window with {across_events.WINDOW_LEAST}+ "
    "earlier rounds)",
    UTILITY_EARLY_5_TEST: "share of a team-side's casts in the first 5 s after the buy phase, "
    "forecast event by event, Brier skill over casts",
    SPOTS_OWN_ACROSS_TEST: "setup spots from the earlier events, seen again at the team's latest "
    "event, against the league's rate of the same spots (share gain)",
    SPOTS_STANDARD_ACROSS_TEST: "the league's standard spots from the team's earlier events, seen "
    "again at its latest event, against the league's rate (share gain)",
    HOLDER_AGENT_TEST: "Operator holder named by agent: of the players in the team's latest "
    "earlier map, the one whose agent the league holds it on most, against the one who held it "
    "most, event by event, hits on maps where the team held it",
    OUTLAW_HOLDER_AGENT_TEST: "Outlaw holder named by agent, the same",
}


class Leftovers(Study[dict[str, RepeatNote]]):
    name = "leftovers"
    hackathon_only = True

    def run(self, store: Store) -> dict[str, RepeatNote]:
        return {
            LIGHT_RECENT_TEST: recent.run(store),
            OPERATOR_WINDOWS_TEST: across_events.operator_windows(store),
            UTILITY_EARLY_5_TEST: across_events.utility_timing(store),
            HOLDER_AGENT_TEST: holder.run(store, Weapon.operator),
            OUTLAW_HOLDER_AGENT_TEST: holder.run(store, Weapon.outlaw),
        }
