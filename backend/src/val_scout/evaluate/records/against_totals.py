from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Evidence, Share
from val_scout.dao.reads.games import games_by_id, series_games, side_rounds
from val_scout.dao.reads.rounds import veto_steps
from val_scout.evaluate.base.bootstrap import NOTHING
from val_scout.evaluate.base.notes import feature_note, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind, HabitTest, VetoAction

if TYPE_CHECKING:
    from val_scout.dao.store import Store

HISTORY_LABEL = "a team's rounds won on a map, counted round by round, equal GRID's map score"
REPLAY_LABEL = "a series' recorded veto names the maps it then played, in that order"


def _check(key: AccuracyKind, label: str, found: list[bool]) -> FeatureNote:
    note = repeat_note(HabitTest.share_gain, NOTHING, teams=0)
    hit = Share(count=sum(found), total=len(found)) if found else None
    evidence = Evidence.history if found else Evidence.untested
    return feature_note(note, key, label).model_copy(update={"hit": hit, "evidence": evidence})


class MatchHistory(Study[FeatureNote]):
    name = "match_history"
    hackathon_only = True

    def run(self, store: Store) -> FeatureNote:
        games = games_by_id(store)
        found = [
            sum(r.won for r in sides) == games[game].rounds_won(team)
            for (game, team), sides in side_rounds(store).items()
        ]
        return _check(AccuracyKind.match_history, HISTORY_LABEL, found)


class Replay(Study[FeatureNote]):
    name = "replay"

    def run(self, store: Store) -> FeatureNote:
        played = series_games(store)
        found = []
        for series, steps in veto_steps(store).items():
            maps = [g.map for g in played.get(series, ())]
            if not maps:
                continue
            planned = [m for _, action, m in steps if action != VetoAction.ban]
            found.append(planned[: len(maps)] == maps)
        return _check(AccuracyKind.replay, REPLAY_LABEL, found)
