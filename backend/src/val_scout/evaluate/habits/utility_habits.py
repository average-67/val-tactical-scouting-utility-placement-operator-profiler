from itertools import groupby
from operator import attrgetter
from typing import TYPE_CHECKING

from val_scout.core.rules import SMOKE_BY
from val_scout.dao.reads.evaluation import units
from val_scout.dao.reads.events import casts
from val_scout.dao.reads.rounds import round_facts
from val_scout.evaluate.base.event_holdout import holdout, row_of
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind, ComboKind, Side
from val_scout.services.utility.combos import any_utility, combos_of
from val_scout.services.utility.stack import CastRound, first_smoke, stacks

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Iterator

    from val_scout.dao.reads.evaluation import Hits, Unit
    from val_scout.dao.store import Store

PRIOR = 100
LEAST = 20
FORECAST = (
    ", the team's rate on the map and side shrunk with 100 rounds against the league's, forecast "
    f"event by event, Brier skill over rounds ({LEAST}+ earlier rounds)"
)
LABELS = {
    AccuracyKind.stacked_placeables: "rounds with three or more traps and turrets in one area",
    AccuracyKind.smoke_by_window: f"rounds with the first smoke out by {SMOKE_BY[0]} s",
    AccuracyKind.wall_flash_combo: "rounds with utility where a flash and a wall go together",
    AccuracyKind.flash_combos: "rounds with utility where a flash goes with a wall or a smoke",
    AccuracyKind.flash_chain: "rounds with utility where two flashes follow each other",
}
COMBOS = {
    AccuracyKind.wall_flash_combo: ComboKind.flash_wall,
    AccuracyKind.flash_combos: ComboKind.flash_combo,
    AccuracyKind.flash_chain: ComboKind.flash_chain,
}

type Counted = dict[AccuracyKind, Hits]


def count(map_name: str, rounds: list[CastRound], total: int) -> Counted:
    def of(did: Callable[[CastRound], object], among: Iterable[CastRound]) -> int:
        return sum(bool(did(r)) for r in among)

    def early(r: CastRound) -> bool:
        first = first_smoke(r.used)
        return first is not None and first <= SMOKE_BY[0]

    used = [r for r in rounds if any_utility(r.used)]
    return {
        AccuracyKind.stacked_placeables: (
            of(lambda r: any(k == "placeable" for _, k in stacks(map_name, r.used)), rounds),
            total,
        ),
        AccuracyKind.smoke_by_window: (of(early, rounds), total),
        **{
            key: (of(lambda r, combo=combo: combo in combos_of(r.used), used), len(used))
            for key, combo in COMBOS.items()
        },
    }


def _counted(store: Store) -> Iterator[tuple[Unit, str, Counted]]:
    facts = round_facts(store)
    for map_name, played in groupby(sorted(units(store), key=attrgetter("map")), attrgetter("map")):
        found = casts(store, map_name)
        for u in played:
            rounds = [
                CastRound(u.game, number, made[0].side, made)
                for number, rows in groupby(found.get(u.pair, ()), key=attrgetter("round"))
                for made in [list(rows)]
            ]
            sides = [fact.side for fact in facts.get(u.pair, {}).values()]
            for side in Side:
                mine = [r for r in rounds if r.side == side]
                yield u, side, count(map_name, mine, sides.count(side))


class UtilityHabits(Study[list[FeatureNote]]):
    name = "utility_habits"
    hackathon_only = True

    def run(self, store: Store) -> list[FeatureNote]:
        counted = list(_counted(store))
        notes = []
        for key, label in LABELS.items():
            rows = [
                row_of(u, f"{u.team}/{u.map}/{side}", f"{u.map}/{side}", found[key])
                for u, side, found in counted
            ]
            notes.append(feature_note(holdout(rows, PRIOR, LEAST), key, label + FORECAST))
        return settle(notes)
