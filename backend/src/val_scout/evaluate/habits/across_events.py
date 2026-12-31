from typing import TYPE_CHECKING

from val_scout.core.rules import (
    ECONOMY_ACROSS_TEST,
    PACE_ACROSS_TEST,
    shrink_of,
)
from val_scout.dao.reads.evaluation import units, won_by_buy
from val_scout.dao.reads.rounds import early_casts
from val_scout.evaluate.base.event_holdout import holdout, row_of
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.habits.habit_rounds import by_unit
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import HabitKey, Side, Weapon
from val_scout.services.operator import timing as operator_timing

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import RepeatNote

LIGHT_LEAST = 4
ACROSS_LEAST = 20
ECONOMY_PRIOR = 100
EARLY_LEAST = 50
WINDOW_LEAST = 8
PACE_ACROSS_LABEL = (
    "pace on attack, forecast event by event from the games before the event: the team's rate "
    "shrunk with the served k against the league's, Brier skill over rounds (teams with "
    f"{ACROSS_LEAST}+ earlier rounds)"
)
ECONOMY_ACROSS_LABEL = (
    "round win rate by buy kind, forecast event by event from the games before the event: "
    "the team's rate on the buy shrunk with 100 rounds against the league's on it, Brier skill "
    f"over rounds (team and buy with {ACROSS_LEAST}+ earlier rounds)"
)


def light_buy(store: Store) -> RepeatNote:
    found = [row_of(u, u.team, "", hits) for u, hits in by_unit(store, HabitKey.light_buy).items()]
    return holdout(found, shrink_of(HabitKey.light_buy), LIGHT_LEAST)


def _pace(store: Store) -> RepeatNote:
    attack = by_unit(store, HabitKey.pace, Side.attacker)
    found = [row_of(u, u.team, "", hits) for u, hits in attack.items()]
    return holdout(found, shrink_of(HabitKey.pace, Side.attacker), ACROSS_LEAST)


def _economy(store: Store) -> RepeatNote:
    found = [row_of(u, f"{u.team}/{buy}", buy, hits) for u, buy, hits in won_by_buy(store)]
    return holdout(found, ECONOMY_PRIOR, ACROSS_LEAST)


class AcrossEvents(Study[list[FeatureNote]]):
    name = "across_events"

    def run(self, store: Store) -> list[FeatureNote]:
        return settle(
            [
                feature_note(_pace(store), PACE_ACROSS_TEST, PACE_ACROSS_LABEL),
                feature_note(_economy(store), ECONOMY_ACROSS_TEST, ECONOMY_ACROSS_LABEL),
            ]
        )


def operator_windows(store: Store) -> RepeatNote:
    seen = operator_timing.stances(store)
    found = []
    for u in units(store):
        for i, rate in enumerate(operator_timing.stood(seen.get(u.pair, {}), Weapon.operator)):
            if rate.total:
                hits = (rate.count, rate.total)
                found.append(row_of(u, f"{u.team}/{u.map}/{i}", f"{u.map}/{i}", hits))
    return holdout(found, ECONOMY_PRIOR, WINDOW_LEAST)


def utility_timing(store: Store) -> RepeatNote:
    casts = early_casts(store)
    found = [
        row_of(u, f"{u.team}/{side}", side, hits)
        for u in units(store)
        for side, hits in casts.get(u.pair, {}).items()
    ]
    return holdout(found, ECONOMY_PRIOR, EARLY_LEAST)
