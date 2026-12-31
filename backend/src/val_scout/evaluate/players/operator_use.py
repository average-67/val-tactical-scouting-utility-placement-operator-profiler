from collections import Counter, defaultdict
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.map.floor import cell_at, inside
from val_scout.core.numbers.order import ranked
from val_scout.core.rules import STAND_SECONDS
from val_scout.dao.reads.evaluation import held_by_side, units
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.direction import chance, compare, rounds_of, verdict
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note, judged, repeat_note
from val_scout.evaluate.base.series_holdout import holdout as series_holdout
from val_scout.evaluate.base.series_holdout import row_of
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.base.walk import by_event
from val_scout.evaluate.players import holder
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind, BuyKind, HabitTest, Side, Weapon
from val_scout.services.operator.holds import armed_rounds, holders
from val_scout.services.operator.timing import held_tracks

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import RepeatNote

PRIOR = 100
LEAST = 20
MAPS_PRIOR = 10
LEAST_MAPS = 5

LABELS = {
    AccuracyKind.operator_holder_at_agent_select: "Operator holder named at agent select: of the "
    "five on the map, the one whose agent the league holds it on most, against the one who held "
    "it most, series by series, hits on maps where the team held it",
    AccuracyKind.operator_hold_by_buy: "Operator held, by buy: the team's rate on the buy shrunk "
    "with 100 rounds against the league's, forecast series by series, Brier skill over rounds "
    f"({LEAST}+ earlier rounds)",
    AccuracyKind.operator_possession_shift: "maps where more than one player held the Operator: "
    "the team's rate shrunk with 10 maps against the league's, forecast series by series, Brier "
    f"skill over maps ({LEAST_MAPS}+ earlier maps)",
    AccuracyKind.operator_setup_cell: "the cell where the team's Operator stands most in the first "
    f"{STAND_SECONDS} s on defense: its most used one on the map against the league's, series by "
    "series, hits on maps",
}
BY_MAP_LABEL = (
    "Operator held on a map and side: teams above or below all teams there stayed so in their next "
    "series, and the team's rate shrunk with 100 rounds forecasts the rounds"
)
WIN_LABEL = (
    "rounds won with an Operator: teams above or below all teams stayed so in their next series, "
    "and the team's rate forecasts the rounds"
)
DUEL_LABEL = (
    "first duels of the Operator holder won: teams above or below all teams stayed so in their "
    "next series, and the team's rate forecasts the duels"
)
LATE_LABEL = (
    "full buys holding an Operator from a series' third map on, against its first two maps (two "
    "sets of rounds)"
)


class Stand(NamedTuple):
    game: int
    series: int
    event: str
    at: datetime
    team: str
    map: str
    cells: Counter[int]


def _top(cells: Counter[int]) -> int | None:
    return next((cell for cell, _ in ranked(cells, 1)), None)


def setup_cells(stands: Iterable[Stand]) -> RepeatNote:
    played = sorted(stands, key=lambda stand: (stand.at, stand.game, stand.team))
    mine: dict[tuple[str, str], Counter[int]] = defaultdict(Counter)
    league: dict[str, Counter[int]] = defaultdict(Counter)
    found: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    teams, maps = set(), 0
    for earlier, event in by_event(played, attrgetter("series")):
        for s in earlier:
            mine[s.team, s.map].update(s.cells)
            league[s.map].update(s.cells)
        for s in event:
            stood, named = _top(s.cells), _top(mine[s.team, s.map])
            if stood is None or named is None:
                continue
            cell = found[s.series]
            cell[0] += named == stood
            cell[2] += _top(league[s.map]) == stood
            cell[1] += 1
            cell[3] += 1
            teams.add(s.team)
            maps += 1
    return repeat_note(HabitTest.share_gain, share_gain(found), teams=len(teams), maps=maps)


def _stands(store: Store) -> Iterable[Stand]:
    tracks = held_tracks(store)
    for u in units(store):
        cells = Counter(
            cell_at(x, y)
            for track in tracks.get(u.pair, ())
            if track.weapon == Weapon.operator and track.side == Side.defender
            for second, x, y in track.places()
            if second < STAND_SECONDS and inside(x, y)
        )
        yield Stand(u.game, u.series, u.event, u.at, u.team, u.map, cells)


def _hold_by_buy(store: Store) -> RepeatNote:
    armed = armed_rounds(store)
    rows = []
    for u in units(store):
        found = armed.get(u.pair, {})
        for buy in BuyKind:
            bought = {r: n for r, n in found.items() if r.buy == buy}
            held = sum(n for r, n in bought.items() if Weapon.operator in r.weapons)
            rows.append(row_of(u, f"{u.team}/{buy}", buy, (held, sum(bought.values()))))
    return series_holdout(rows, PRIOR, LEAST)


def _changes_hands(store: Store) -> RepeatNote:
    held = holders(store)
    rows = []
    for u in units(store):
        players = {h.player for h in held.get(u.pair, {}) if h.weapon == Weapon.operator}
        if players:
            rows.append(row_of(u, u.team, "", (int(len(players) > 1), 1)))
    return series_holdout(rows, MAPS_PRIOR, LEAST_MAPS)


def _hold_by_map(store: Store) -> FeatureNote:
    chances = []
    for u, side, hits in held_by_side(store, Weapon.operator):
        who = f"{u.team}/{u.map}/{side}"
        chances.append(chance(u, who, who, f"{u.map}/{side}", hits))
    compared = compare(chances, PRIOR, rounds_of(store))
    return verdict(compared, AccuracyKind.operator_hold_by_map, BY_MAP_LABEL)


def _with_the_holder(store: Store) -> list[FeatureNote]:
    armed, held = armed_rounds(store), holders(store)
    wins, duels = [], []
    for u in units(store):
        with_it = {r: n for r, n in armed.get(u.pair, {}).items() if Weapon.operator in r.weapons}
        won = (sum(n for r, n in with_it.items() if r.won), sum(with_it.values()))
        wins.append(chance(u, u.team, u.team, "", won))
        found = {h: n for h, n in held.get(u.pair, {}).items() if h.weapon == Weapon.operator}
        first = sum(n for h, n in found.items() if h.duel_won is True)
        duel = (first, first + sum(n for h, n in found.items() if h.duel_won is False))
        duels.append(chance(u, u.team, u.team, "", duel))
    rounds = rounds_of(store)
    return [
        verdict(compare(wins, PRIOR, rounds), AccuracyKind.operator_win, WIN_LABEL),
        verdict(compare(duels, PRIOR, rounds), AccuracyKind.operator_opening_duel, DUEL_LABEL),
    ]


def _late_buys(store: Store) -> FeatureNote:
    armed = armed_rounds(store)
    out: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for u in units(store):
        for r, n in armed.get(u.pair, {}).items():
            if r.buy == BuyKind.full:
                at = 0 if r.late else 2
                out[u.series][at] += n * (Weapon.operator in r.weapons)
                out[u.series][at + 1] += n
    note = repeat_note(HabitTest.share_gain, share_gain(out).without_p(), teams=0)
    return judged(feature_note(note, AccuracyKind.operator_late_buys, LATE_LABEL))


class OperatorUse(Study[list[FeatureNote]]):
    name = "operator_use"

    def run(self, store: Store) -> list[FeatureNote]:
        found = {
            AccuracyKind.operator_holder_at_agent_select: holder.run(
                store, Weapon.operator, at_select=True
            ),
            AccuracyKind.operator_hold_by_buy: _hold_by_buy(store),
            AccuracyKind.operator_possession_shift: _changes_hands(store),
            AccuracyKind.operator_setup_cell: setup_cells(_stands(store)),
        }
        return [
            *settle([feature_note(found[key], key, label) for key, label in LABELS.items()]),
            _hold_by_map(store),
            *_with_the_holder(store),
            _late_buys(store),
        ]
