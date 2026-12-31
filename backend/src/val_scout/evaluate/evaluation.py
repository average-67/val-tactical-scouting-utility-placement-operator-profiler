import logging
import time
from collections import Counter
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor, as_completed
from typing import TYPE_CHECKING, Any

from val_scout.core.rules import (
    HOLDER_AGENT_TEST,
    LIGHT_RECENT_TEST,
    OPERATOR_WINDOWS_TEST,
    OUTLAW_HOLDER_AGENT_TEST,
    SPOT_PLACEABLE_TEST,
    SPOT_PLAYER_TEST,
    SPOTS_OWN_ACROSS_TEST,
    SPOTS_STANDARD_ACROSS_TEST,
    UTILITY_EARLY_5_TEST,
)
from val_scout.dao.reads.evaluation import units
from val_scout.dao.reads.games import map_names
from val_scout.dao.store import Store, connect
from val_scout.evaluate import (
    across_events,
    aim,
    angles,
    first_ban,
    flags,
    halves,
    hits,
    holder,
    next_agents,
    player_holdout,
    protect,
    recent,
    review,
    spots_player,
    spots_team,
    traits,
    veto_holdout,
    win_chance,
)
from val_scout.evaluate.bootstrap import share_gain
from val_scout.evaluate.family import settle
from val_scout.evaluate.notes import feature_note, habit_note, team_note
from val_scout.schemas.enums import HabitKey, HabitTest, Side, Weapon
from val_scout.schemas.evaluation import Evaluation, FeatureNote, HabitNote, RepeatNote
from val_scout.services.operator import timing as operator_timing

if TYPE_CHECKING:
    from val_scout.core.evidence import Share

type Stage = Callable[[Store], Any]

LEFTOVER_LABELS = {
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


def _habits(store: Store) -> list[HabitNote]:
    split = halves.Halves(store)
    return [
        split.correlated(HabitKey.pace, Side.attacker),
        split.correlated(HabitKey.pace, Side.defender),
        split.correlated(HabitKey.trade),
        split.skilled(HabitKey.operator_gun_buys),
        split.correlated(HabitKey.post_plant, Side.attacker),
        split.correlated(HabitKey.spacing, Side.attacker),
        split.skilled(HabitKey.pistol),
        split.comps(),
        habit_note(HabitKey.light_buy, None, across_events.light_buy(store)),
    ]


def _leftovers(store: Store) -> dict[str, RepeatNote]:
    return {
        LIGHT_RECENT_TEST: recent.run(store),
        OPERATOR_WINDOWS_TEST: across_events.operator_windows(store),
        UTILITY_EARLY_5_TEST: across_events.utility_timing(store),
        HOLDER_AGENT_TEST: holder.run(store, Weapon.operator),
        OUTLAW_HOLDER_AGENT_TEST: holder.run(store, Weapon.outlaw),
    }


def _operator_curve(store: Store) -> list[Share]:
    total: Counter[operator_timing.Seen] = Counter()
    for found in operator_timing.stances(store).values():
        total.update(found)
    return operator_timing.stood(total, Weapon.operator)


STAGES: dict[str, Stage] = {
    "win_chance": win_chance.run,
    "protect": protect.run,
    "review": review.holdout,
    "aim": aim.holdout,
    "angles": angles.holdout,
    "hits": hits.holdout,
    "next_agents": next_agents.holdout,
    "traits": traits.run,
    "flags": flags.run,
    "across_events": across_events.run,
    "leftovers": _leftovers,
    "habits": _habits,
    "operator_curve": _operator_curve,
    "agent_pool": player_holdout.run,
    "first_ban": first_ban.run,
    "vetoes": veto_holdout.holdout,
    "games": lambda store: halves.games_by_team(units(store)),
}
SPOTS: dict[str, Callable[[Store, str], Any]] = {
    "spots_team": spots_team.of_map,
    "spots_player": spots_player.of_map,
}
log = logging.getLogger("val_scout")


def _stage(url: str, name: str, map_name: str | None) -> Any:  # noqa: ANN401
    engine = connect(url)
    try:
        store = Store(engine, detail_only=True)
        return SPOTS[name](store, map_name) if map_name else STAGES[name](store)
    finally:
        engine.dispose()


def _maps(url: str) -> list[str]:
    engine = connect(url)
    try:
        return map_names(Store(engine, detail_only=True))
    finally:
        engine.dispose()


def _collected(found: dict[tuple[str, str | None], Any]) -> Evaluation:
    done = {name: result for (name, m), result in found.items() if m is None}
    on_maps = {
        name: [found[key] for key in sorted(k for k in found if k[0] == name and k[1])]
        for name in SPOTS
    }
    games = done["games"]

    def gained(counts: spots_team.Counts) -> RepeatNote:
        return team_note(HabitTest.share_gain, share_gain(counts), games)

    def plain(counts: spots_team.Counts) -> RepeatNote:
        return team_note(HabitTest.share_gain, share_gain(counts).without_p(), games)

    own, standard = spots_team.total(x.halves for x in on_maps["spots_team"])
    own_across, standard_across = spots_team.total(x.newest_event for x in on_maps["spots_team"])
    leftovers = done["leftovers"] | {
        SPOTS_OWN_ACROSS_TEST: gained(own_across),
        SPOTS_STANDARD_ACROSS_TEST: gained(standard_across),
    }
    win_note, under_note, win_bands = done["win_chance"]
    vetoed, replay = done["vetoes"]
    players = spots_player.notes(on_maps["spots_player"])
    features: list[FeatureNote] = [
        win_note,
        under_note,
        *done["protect"],
        *done["review"],
        *done["aim"],
        *done["angles"],
        *done["hits"],
        *done["next_agents"].notes,
        *done["traits"],
        *done["flags"],
        *done["across_events"],
        *settle(
            [feature_note(leftovers[key], key, label) for key, label in LEFTOVER_LABELS.items()]
        ),
    ]
    return Evaluation(
        features=features,
        win_bands=win_bands,
        habit_notes=done["habits"],
        operator_curve=done["operator_curve"],
        agent_pool=done["agent_pool"],
        spots_player=players[SPOT_PLAYER_TEST],
        spots_player_placeable=players[SPOT_PLACEABLE_TEST],
        spots_own=plain(own),
        spots_standard=plain(standard),
        first_ban=done["first_ban"],
        veto_holdout=vetoed,
        replay=replay,
        agents=done["next_agents"].records,
        agents_by_last=done["next_agents"].by_last,
    )


def run(url: str, workers: int = 1) -> Evaluation:
    started = time.monotonic()
    tasks = [*((name, m) for m in _maps(url) for name in SPOTS), *((name, None) for name in STAGES)]
    found: dict[tuple[str, str | None], Any] = {}
    with ProcessPoolExecutor(workers, max_tasks_per_child=1) as pool:
        stages = {pool.submit(_stage, url, *task): task for task in tasks}
        for done in as_completed(stages):
            task = stages[done]
            found[task] = done.result()
            name = " ".join(filter(None, task))
            log.info("evaluate %s done after %.0f s", name, time.monotonic() - started)
    return _collected(found)
