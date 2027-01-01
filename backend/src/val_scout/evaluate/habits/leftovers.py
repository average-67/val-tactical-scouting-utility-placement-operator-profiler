from typing import TYPE_CHECKING

from val_scout.core.rules import (
    HOLDER_AGENT_TEST,
    LIGHT_RECENT_TEST,
    OPERATOR_WINDOWS_TEST,
    OUTLAW_HOLDER_AGENT_TEST,
)
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.habits import recent
from val_scout.evaluate.players import holder
from val_scout.evaluate.players.operator_windows import WINDOW_LEAST, operator_windows
from val_scout.schemas.checks.evaluation import RepeatNote
from val_scout.schemas.enums import Weapon

if TYPE_CHECKING:
    from val_scout.dao.store import Store

LABELS = {
    LIGHT_RECENT_TEST: "light buy after a lost pistol: the team's last 3 series blended (10 rounds "
    "of its shrunk rate) against its shrunk rate, series by series, Brier skill over rounds",
    OPERATOR_WINDOWS_TEST: "Operator on defense, forward or held back in each 20 s window: the "
    "team's rate on the map shrunk with 100 rounds against the league's, forecast series by "
    f"series, Brier skill over rounds (team, map and window with {WINDOW_LEAST}+ "
    "earlier rounds)",
    HOLDER_AGENT_TEST: "Operator holder before agents are picked: the player of the team's last "
    "five with the best Operator share on the agent he last played on the map (100 rounds of all "
    "teams' on that agent added), against who had it most on the map before, series by series",
    OUTLAW_HOLDER_AGENT_TEST: "Outlaw holder the same way, against the biggest Outlaw share in "
    "his last 10 maps",
}


class Leftovers(Study[dict[str, RepeatNote]]):
    name = "leftovers"
    hackathon_only = True

    def run(self, store: Store) -> dict[str, RepeatNote]:
        return {
            LIGHT_RECENT_TEST: recent.run(store),
            OPERATOR_WINDOWS_TEST: operator_windows(store),
            HOLDER_AGENT_TEST: holder.run(store, Weapon.operator),
            OUTLAW_HOLDER_AGENT_TEST: holder.run(store, Weapon.outlaw),
        }
