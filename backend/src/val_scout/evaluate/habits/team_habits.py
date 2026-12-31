from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from val_scout.core.numbers.order import ranked
from val_scout.core.rules import HALF_ROUNDS, shrink_of
from val_scout.dao.reads.evaluation import units
from val_scout.dao.reads.rounds import round_results
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.direction import chance, compare, rounds_of, verdict
from val_scout.evaluate.base.notes import habit_note, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.habits.habit_rounds import by_side
from val_scout.schemas.checks.evaluation import HabitNote
from val_scout.schemas.enums import HabitKey, HabitTest, Side
from val_scout.services.rounds.habits import comps

if TYPE_CHECKING:
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.evaluate.base.direction import Chance, Compared

PISTOL_ROUNDS = (1, HALF_ROUNDS + 1)
SIDED = (
    (HabitKey.pace, Side.attacker),
    (HabitKey.pace, Side.defender),
    (HabitKey.post_plant, Side.attacker),
    (HabitKey.spacing, Side.attacker),
)
POOLED = (
    HabitKey.trade,
    HabitKey.operator_gun_buys,
    HabitKey.light_buy,
    HabitKey.utility_5,
)


def _note(store: Store, key: HabitKey, side: Side | None) -> HabitNote:
    chances = []
    for u, played, hits in by_side(store, key):
        if side in {None, played}:
            who = f"{u.team}/{side or ''}"
            chances.append(chance(u, who, who, f"{u.map}/{played}", hits))
    compared = compare(chances, shrink_of(key, side), rounds_of(store))
    return _habit(compared, key, side)


def _habit(compared: Compared, key: HabitKey, side: Side | None) -> HabitNote:
    found = verdict(compared, key.value, key.value, offset=True)
    return HabitNote(
        **found.model_dump(exclude={"key", "label"}),
        key=key,
        side=side,
    )


def comp_note(store: Store) -> HabitNote:
    picked = comps(store)
    played = [(u, picked[u.pair]) for u in units(store) if u.pair in picked]
    starts: dict[int, datetime] = {}
    for u, _ in played:
        starts[u.series] = min(starts.get(u.series, u.at), u.at)
    mine: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    league: dict[str, Counter[str]] = defaultdict(Counter)
    out: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    teams: set[str] = set()
    games: set[int] = set()
    ordered = sorted(played, key=lambda p: (starts[p[0].series], p[0].series))
    for _, group in groupby(ordered, key=lambda p: starts[p[0].series]):
        together = list(group)
        for u, comp in together:
            if mine[u.team, u.map]:
                row = out[u.series]
                row[0] += comp == ranked(mine[u.team, u.map], 1)[0][0]
                row[1] += 1
                row[2] += comp == ranked(league[u.map], 1)[0][0]
                row[3] += 1
                teams.add(u.team)
                games.add(u.game)
        for u, comp in together:
            mine[u.team, u.map][comp] += 1
            league[u.map][comp] += 1
    note = repeat_note(
        HabitTest.share_gain, share_gain(out).without_p(), teams=len(teams), maps=len(games)
    )
    return habit_note(HabitKey.comp, None, note)


class TeamHabits(Study[list[HabitNote]]):
    name = "habits"
    hackathon_only = True

    def run(self, store: Store) -> list[HabitNote]:
        return [
            *(_note(store, key, side) for key, side in SIDED),
            *(_note(store, key, None) for key in POOLED),
        ]


def _pistols(store: Store) -> list[Chance]:
    found = round_results(store)
    out = []
    for u in units(store):
        sides: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))
        for r in found.get(u.pair, ()):
            if r.round in PISTOL_ROUNDS:
                won, played = sides[r.side]
                sides[r.side] = (won + r.won, played + 1)
        out += [chance(u, u.team, u.team, f"{u.map}/{side}", hits) for side, hits in sides.items()]
    return out


class Pistol(Study[HabitNote]):
    name = "pistol"

    def run(self, store: Store) -> HabitNote:
        compared = compare(_pistols(store), shrink_of(HabitKey.pistol), rounds_of(store))
        return _habit(compared, HabitKey.pistol, None)


class Comps(Study[HabitNote]):
    name = "comps"

    def run(self, store: Store) -> HabitNote:
        return comp_note(store)
