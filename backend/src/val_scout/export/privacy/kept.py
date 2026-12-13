# The kept units as the build database holds them: what the writer and the leak scan both read
# to build their relations.

from collections import Counter
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from val_scout.core.floor import one_game
from val_scout.export import keep
from val_scout.export.privacy.relations import WindowTree, window_tree

if TYPE_CHECKING:
    from sqlalchemy import Connection


@dataclass(frozen=True)
class Kept:
    windows: set[str]
    games: dict[tuple[str, str, str], int]  # kept maps per (team, map, window)
    player_maps: dict[tuple[str, str, str, str], int]  # (team, map or "", window, player)
    catalog_teams: dict[str, tuple[int, int, int, int, bool]] = field(default_factory=dict)
    window_kinds: dict[tuple[str, str], str] = field(default_factory=dict)
    season_events: dict[tuple[str, str], set[str]] = field(default_factory=dict)
    members: dict[tuple[str, str], frozenset[str]] = field(default_factory=dict)  # games per window
    _trees: dict[str, WindowTree] = field(
        default_factory=dict, init=False, compare=False, repr=False
    )

    # one team's window tree, built once: the writer and the scan ask for it per feature
    def tree(self, team: str) -> WindowTree:
        if (found := self._trees.get(team)) is None:
            found = self._trees[team] = window_tree(
                team, self.window_kinds, self.season_events, self.members
            )
        return found

    @classmethod
    def of(cls, conn: Connection) -> Kept:
        found = [*keep.windows(conn), *keep.opponent_windows(conn)]
        games = Counter((k.team, k.map, k.window) for k in found)
        played: dict[tuple[str, str, str, str], set[str]] = {}
        for team, game, m, w, player in keep.kept_players(conn):
            for mm in (m, ""):
                played.setdefault((team, mm, w, player), set()).add(game)
        player_maps = {key: len(g) for key, g in played.items()}
        team_games: dict[str, list[keep.KeptGame]] = {}
        for game in keep.team_games(conn):
            team_games.setdefault(game.team, []).append(game)
        team_series: dict[str, list[bool | None]] = {}
        for team, _, _, won, _ in keep.team_series(conn):
            team_series.setdefault(team, []).append(won)
        catalog_teams = {}
        for team, team_found in team_games.items():
            series = team_series.get(team, [])
            hidden = one_game(len(series))
            catalog_teams[team] = (
                len(team_found),
                sum(1 for game in team_found if game.won),
                0 if hidden else len(series),
                0 if hidden else sum(1 for won in series if won),
                hidden,
            )
        window_kinds: dict[tuple[str, str], str] = {}
        season_games: dict[tuple[str, str], set[str]] = {}
        event_games: dict[tuple[str, str], set[str]] = {}
        games_of: dict[tuple[str, str], set[str]] = {}
        for team, game, _, window, kind in keep.window_membership(conn):
            window_kinds[team, window] = kind
            games_of.setdefault((team, window), set()).add(game)
            if kind == "season":
                season_games.setdefault((team, window), set()).add(game)
            elif kind == "event":
                event_games.setdefault((team, window), set()).add(game)
        season_events = {
            season: {
                event[1]
                for event, event_games_found in event_games.items()
                if event[0] == season[0] and event_games_found & season_games_found
            }
            for season, season_games_found in season_games.items()
        }
        return cls(
            {k.window for k in found},
            dict(games),
            player_maps,
            catalog_teams,
            window_kinds,
            season_events,
            {key: frozenset(found) for key, found in games_of.items()},
        )
