from collections import Counter
from dataclasses import replace
from functools import cached_property
from typing import TYPE_CHECKING

from val_scout.core.numbers.order import ranked
from val_scout.core.windows import patch_ends, scope_parts, window_scope
from val_scout.dao.reads.games import (
    games,
    games_of,
    handles,
    latest_event,
    map_names,
    player_places,
    seats,
    tracked_teams,
)
from val_scout.schemas.catalog import (
    FiltersOut,
    HealthOut,
    OpponentGames,
    PlayerPlacesOut,
    TeamEntry,
    ValueGames,
)
from val_scout.schemas.enums import HealthStatus
from val_scout.schemas.window import Window
from val_scout.services.live.teams import team_entries
from val_scout.services.live.windows import patches_of, team_windows
from val_scout.services.matches.slices import Slice, detail_games, games_in

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.live.logos import Logos

PLACES_SOURCE = "vlr.gg; Liquipedia (CC BY-SA 3.0)"


def _values(found: dict[str, int]) -> list[ValueGames]:
    return [ValueGames(value=value, games=n) for value, n in found.items()]


def _most_first(found: Counter[str]) -> list[ValueGames]:
    return _values(dict(ranked(found)))


class Catalog:
    def __init__(self, store: Store, logos: Logos) -> None:
        self._store, self._logos = store, logos

    @cached_property
    def slugs(self) -> frozenset[str]:
        return frozenset(tracked_teams(self._store))

    @cached_property
    def teams(self) -> list[TeamEntry]:
        return team_entries(self._store, self._logos)

    @cached_property
    def places(self) -> PlayerPlacesOut:
        return PlayerPlacesOut(source=PLACES_SOURCE, players=player_places(self._store))

    @property
    def maps(self) -> list[str]:
        return map_names(self._store)

    def health(self) -> HealthOut:
        played = len(games(self._store))
        return HealthOut(
            status=HealthStatus.ok if played else HealthStatus.no_data,
            data_cut=latest_event(self._store) or "",
            teams=len(self.slugs),
            played=played,
        )

    def has_window(self, team: str, window: str) -> bool:
        return team_windows(self._store, team).has(window)

    def is_event(self, team: str, window: str) -> bool:
        return window in {w.value for w in team_windows(self._store, team).events}

    def plays_in(self, team: str, window: str) -> bool:
        return bool(games_in(self._store, Slice(team, window)))

    def window(self, team: str, key: str) -> Window:
        parts = scope_parts(key)
        names = {g.event_key: g.event for g in reversed(games_of(self._store)[team])}
        return Window(
            key=key,
            seasons=sorted((p for p in parts if p.isdigit()), reverse=True),
            events=[name for event, name in names.items() if event in parts],
            patches=list(patch_ends(key) or ()),
        )

    def filter_values(self, s: Slice) -> FiltersOut:
        found = team_windows(self._store, s.team, s.map)
        inside = games_in(self._store, replace(s, window=window_scope(s.window)))
        here = games_in(self._store, s)
        names = handles(self._store)
        lineups = [seats(self._store).get((g.game, s.team), ()) for g in here]
        agents = Counter(a for five in lineups for a in {x.agent for x in five if x.agent})
        players = Counter(p for five in lineups for p in {names[x.player] for x in five})
        return FiltersOut(
            window=self.window(s.team, s.window),
            games=len(here),
            seasons=found.seasons,
            events=found.events,
            patches=patches_of(inside),
            maps=_most_first(Counter(g.map for g in here)),
            agents=_most_first(agents),
            players=_most_first(players),
            opponents=self._opponents(s),
        )

    def _opponents(self, s: Slice) -> list[OpponentGames]:
        met = Counter(g.opponent(s.team) for g in games_in(self._store, s))
        out = []
        for other, n in ranked(Counter({t: n for t, n in met.items() if t in self.slugs})):
            against = Slice(s.team, s.window, s.map, other)
            detail = detail_games(self._store, against)
            by_map = Counter(g.map for g in games_in(self._store, against))
            answered = {g.map for g in detail}
            out.append(
                OpponentGames(
                    value=other,
                    games=n,
                    detail=len(detail),
                    by_map=[ValueGames(value=m, games=by_map[m]) for m in sorted(answered)],
                )
            )
        return out
