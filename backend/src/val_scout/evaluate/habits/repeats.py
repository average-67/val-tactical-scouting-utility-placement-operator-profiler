from typing import TYPE_CHECKING

from val_scout.evaluate.base.notes import habit_note
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.habits import across_events, halves
from val_scout.schemas.checks.evaluation import HabitNote
from val_scout.schemas.enums import HabitKey, Side

if TYPE_CHECKING:
    from val_scout.dao.store import Store


class Repeats(Study[list[HabitNote]]):
    name = "habits"
    hackathon_only = True

    def run(self, store: Store) -> list[HabitNote]:
        split = halves.Halves(store)
        return [
            split.correlated(HabitKey.pace, Side.attacker),
            split.correlated(HabitKey.pace, Side.defender),
            split.correlated(HabitKey.trade),
            split.skilled(HabitKey.operator_gun_buys),
            split.correlated(HabitKey.post_plant, Side.attacker),
            split.correlated(HabitKey.spacing, Side.attacker),
            split.skilled(HabitKey.pistol),
            habit_note(HabitKey.light_buy, None, across_events.light_buy(store)),
        ]


class Comps(Study[HabitNote]):
    name = "comps"

    def run(self, store: Store) -> HabitNote:
        return halves.Halves(store).comps()
