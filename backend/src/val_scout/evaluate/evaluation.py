import logging
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from typing import TYPE_CHECKING, Any

from val_scout.core.rules import SPOT_PLACEABLE_TEST, SPOT_PLAYER_TEST
from val_scout.dao.reads.games import map_names
from val_scout.dao.store import Store, connect
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note, team_note
from val_scout.evaluate.forecast.map_record import MapRecord
from val_scout.evaluate.forecast.round_chance import RoundChance
from val_scout.evaluate.forecast.win_chance import WinChance
from val_scout.evaluate.habits import leftovers
from val_scout.evaluate.habits.economy import Economy
from val_scout.evaluate.habits.first_duels import FirstDuels
from val_scout.evaluate.habits.flags import Flags
from val_scout.evaluate.habits.leftovers import Leftovers
from val_scout.evaluate.habits.review import Review
from val_scout.evaluate.habits.team_habits import Comps, Pistol, TeamHabits
from val_scout.evaluate.habits.utility_habits import UtilityHabits
from val_scout.evaluate.habits.utility_places import UtilityPlaces
from val_scout.evaluate.players.aim import Aim
from val_scout.evaluate.players.angles import Angles
from val_scout.evaluate.players.next_agents import NextAgents
from val_scout.evaluate.players.operator_curve import OperatorCurve
from val_scout.evaluate.players.operator_use import OperatorUse
from val_scout.evaluate.players.player_holdout import AgentPool
from val_scout.evaluate.players.traits import Traits
from val_scout.evaluate.records.against_totals import MatchHistory, Replay
from val_scout.evaluate.spots import players as spots_player
from val_scout.evaluate.spots import teams as spots_team
from val_scout.evaluate.veto.first_ban import FirstBan
from val_scout.evaluate.veto.holdout import Vetoes
from val_scout.evaluate.veto.protect import Protect
from val_scout.schemas.checks.evaluation import Evaluation
from val_scout.schemas.enums import HabitTest

if TYPE_CHECKING:
    from val_scout.evaluate.base.study import MapStudy, Study
    from val_scout.schemas.checks.evaluation import FeatureNote, RepeatNote

type Task = tuple[str, str | None]

STUDIES: dict[str, Study[Any]] = {
    s.name: s
    for s in (
        WinChance(),
        Protect(),
        Review(),
        Aim(),
        Angles(),
        NextAgents(),
        Traits(),
        Flags(),
        Economy(),
        UtilityPlaces(),
        FirstDuels(),
        RoundChance(),
        MapRecord(),
        MatchHistory(),
        Replay(),
        Leftovers(),
        TeamHabits(),
        Pistol(),
        Comps(),
        OperatorCurve(),
        OperatorUse(),
        UtilityHabits(),
        AgentPool(),
        FirstBan(),
        Vetoes(),
        spots_team.Games(),
    )
}
ON_MAPS: dict[str, MapStudy[Any]] = {
    s.name: s for s in (spots_team.TeamSpots(), spots_player.PlayerSpots())
}
log = logging.getLogger("val_scout")


def _one(url: str, name: str, map_name: str | None) -> object:
    engine = connect(url)
    try:
        if map_name:
            return ON_MAPS[name].run(Store(engine, detail_only=True), map_name)
        study = STUDIES[name]
        return study.run(Store(engine, detail_only=study.hackathon_only))
    finally:
        engine.dispose()


def _maps(url: str) -> list[str]:
    engine = connect(url)
    try:
        return map_names(Store(engine, detail_only=True))
    finally:
        engine.dispose()


def _collected(found: dict[Task, Any]) -> Evaluation:
    done = {name: result for (name, m), result in found.items() if m is None}
    on_maps = {
        name: [found[key] for key in sorted(k for k in found if k[0] == name and k[1])]
        for name in ON_MAPS
    }
    games = done["games"]

    def gained(counts: spots_team.Counts) -> RepeatNote:
        rounded = {team: [round(v) for v in row] for team, row in counts.items()}
        return team_note(HabitTest.share_gain, share_gain(rounded).without_p(), games)

    spots = spots_team.total(on_maps["spots_team"])
    win_note, under_note, win_bands = done["win_chance"]
    vetoed, replay = done["vetoes"]
    round_note, round_bands = done["round_chance"]
    players = spots_player.notes(on_maps["spots_player"])
    features: list[FeatureNote] = [
        win_note,
        under_note,
        *done["protect"],
        *done["review"],
        *done["aim"],
        *done["angles"],
        *done["utility_places"],
        *done["next_agents"].notes,
        *done["traits"],
        *done["flags"],
        done["economy"],
        done["first_duels"],
        round_note,
        done["map_record"],
        done["match_history"],
        done["replay"],
        *done["operator_use"],
        *done["utility_habits"],
        *settle(
            [
                feature_note(done["leftovers"][key], key, label)
                for key, label in leftovers.LABELS.items()
            ]
        ),
    ]
    return Evaluation(
        features=features,
        win_bands=win_bands,
        habit_notes=[*done["habits"], done["pistol"], done["comps"]],
        operator_curve=done["operator_curve"],
        agent_pool=done["agent_pool"],
        spots_player=players[SPOT_PLAYER_TEST],
        spots_player_placeable=players[SPOT_PLACEABLE_TEST],
        round_bands=round_bands,
        spots_own=gained(spots["own"]),
        spots_seen=gained(spots["seen"]),
        spots_standard=gained(spots["standard"]),
        first_ban=done["first_ban"],
        veto_holdout=vetoed,
        replay=replay,
        agents=done["next_agents"].records,
        agents_by_last=done["next_agents"].by_last,
    )


def run(url: str, workers: int = 1) -> Evaluation:
    started = time.monotonic()
    tasks: list[Task] = [
        *((name, m) for m in _maps(url) for name in ON_MAPS),
        *((name, None) for name in STUDIES),
    ]
    found: dict[Task, Any] = {}
    with ProcessPoolExecutor(workers, max_tasks_per_child=1) as pool:
        running = {pool.submit(_one, url, *task): task for task in tasks}
        for done in as_completed(running):
            task = running[done]
            found[task] = done.result()
            name = " ".join(filter(None, task))
            log.info("evaluate %s done after %.0f s", name, time.monotonic() - started)
    return _collected(found)
