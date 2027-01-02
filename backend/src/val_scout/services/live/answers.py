from dataclasses import dataclass
from functools import partial
from typing import TYPE_CHECKING

from val_scout.core.errors import NotFound
from val_scout.core.windows import ALL
from val_scout.schemas.enums import ErrorCode, Gun, Weapon
from val_scout.services.fights import fight_cells
from val_scout.services.map import maps, positions
from val_scout.services.matches import history, one_game, review
from val_scout.services.matches.slices import Slice, detail_games, games_in
from val_scout.services.operator import holds, timing
from val_scout.services.players import players
from val_scout.services.rounds import habits, overview, spike
from val_scout.services.spots import build as spots
from val_scout.services.veto import history as veto
from val_scout.services.veto import protect

if TYPE_CHECKING:
    from collections.abc import Callable, Collection

    from val_scout.dao.store import Store
    from val_scout.schemas.common import GameRef
    from val_scout.schemas.map.maps import FightsLayer, PositionsOut, UtilityLayer
    from val_scout.schemas.map.spots import SpotsOut
    from val_scout.schemas.matches.history import HistoryOut
    from val_scout.schemas.matches.one_game import OneGameOut, OneRoundOut
    from val_scout.schemas.operator.holds import OperatorOut
    from val_scout.schemas.operator.timing import OperatorTimingOut
    from val_scout.schemas.players import PlayersOut
    from val_scout.schemas.rounds.habits import HabitsOut
    from val_scout.schemas.rounds.overview import OverviewOut
    from val_scout.schemas.rounds.spike import SpikeOut
    from val_scout.schemas.veto import ProtectOut, VetoOut
    from val_scout.schemas.window import Windowed
    from val_scout.services.matches.history import Who


@dataclass(frozen=True, slots=True)
class Topic[T: Windowed]:
    name: str
    build: Callable[[Store, Slice], T | None]
    needs_detail: bool = True
    missing: ErrorCode = ErrorCode.no_games_in_window

    def games(self, store: Store, s: Slice) -> int:
        return len((detail_games if self.needs_detail and s.map else games_in)(store, s))


class Answers:
    def __init__(self, store: Store, replayed: Collection[tuple[str, str]] = ()) -> None:
        self.store, self.replayed = store, replayed

    def find[T: Windowed](self, topic: Topic[T], s: Slice) -> T | None:
        if not (detail_games if topic.needs_detail else games_in)(self.store, s):
            return None
        return self.store.keep_recent((topic, s), lambda: topic.build(self.store, s))

    def read[T: Windowed](self, topic: Topic[T], s: Slice, **asked: str) -> T:
        found = self.find(topic, s)
        if found is not None:
            return found
        cuts = {name: cut for name in ("map", "opponent") if (cut := getattr(s, name))}
        named = {"team": s.team, "window": s.window, **cuts, **asked}
        if not games_in(self.store, s):
            raise NotFound(ErrorCode.no_games_in_window, **named)
        if topic.needs_detail and not detail_games(self.store, s):
            raise NotFound(ErrorCode.no_round_detail, **named, feature=topic.name)
        if topic.missing == ErrorCode.not_recorded:
            raise NotFound(topic.missing, **named, feature=topic.name)
        raise NotFound(topic.missing, **named)

    def history(self, s: Slice, who: Who, refs: Collection[GameRef] | None) -> HistoryOut:
        found = history.build(self.store, s, who, refs)
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=s.team, window=s.window)
        reviewed = review.reviewed(self.store, s.team)
        matches = [
            m.model_copy(
                update={"replay": (s.team, m.key) in self.replayed, "review": m.key in reviewed}
            )
            for m in found.matches
        ]
        return found.model_copy(update={"matches": matches})

    def game(self, team: str, series: str, number: int) -> OneGameOut | None:
        key = ("one game", team, series, number)
        return self.store.keep_recent(key, lambda: one_game.build(self.store, team, series, number))

    def round(self, team: str, series: str, number: int, chosen: int) -> OneRoundOut | None:
        key = ("one round", team, series, number, chosen)
        return self.store.keep_recent(
            key, lambda: one_game.play_back(self.store, team, series, number, chosen)
        )

    def warm(self, team: str) -> None:
        for topic in (OVERVIEW, HABITS, PLAYERS, VETO, SPIKE, PROTECT, HOLDS[Weapon.operator]):
            self.find(topic, Slice(team, ALL))
        for map_name in {g.map for g in detail_games(self.store, Slice(team, ALL))}:
            for topic in (SPOTS, UTILITY, FIGHTS, TIMING[Weapon.operator]):
                self.find(topic, Slice(team, ALL, map_name))
        review.reviewed(self.store, team)


OVERVIEW: Topic[OverviewOut] = Topic("overview", overview.build, needs_detail=False)
PLAYERS: Topic[PlayersOut] = Topic("players", players.build, needs_detail=False)
HABITS: Topic[HabitsOut] = Topic("habits", habits.build, needs_detail=False)
VETO: Topic[VetoOut] = Topic("veto", veto.build, needs_detail=False, missing=ErrorCode.not_recorded)
PROTECT: Topic[ProtectOut] = Topic("protect", protect.build, needs_detail=False)
SPIKE: Topic[SpikeOut] = Topic("spike", spike.build)
SPOTS: Topic[SpotsOut] = Topic("spots", spots.build)
UTILITY: Topic[UtilityLayer] = Topic("maps_utility", maps.build)
FIGHTS: Topic[FightsLayer] = Topic("maps_fights", fight_cells.build)
POSITIONS: dict[Gun | None, Topic[PositionsOut]] = {
    gun: Topic("maps_positions", partial(positions.build, gun=gun)) for gun in (None, *Gun)
}
HOLDS: dict[Weapon, Topic[OperatorOut]] = {
    w: Topic("operator", partial(holds.build, weapon=w)) for w in Weapon
}
TIMING: dict[Weapon, Topic[OperatorTimingOut]] = {
    w: Topic("operator_timing", partial(timing.build, weapon=w)) for w in Weapon
}
