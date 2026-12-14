# The kept units of the build database, read by the writer and the leak scan.

from collections import Counter
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from val_scout.core.floor import one_game
from val_scout.export import kept_rows
from val_scout.export.privacy.relations import WindowTree, window_tree
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection


@dataclass(frozen=True)
class KeptUnits:
    windows: set[str]
    games: dict[tuple[str, str, str], int]  # kept maps per (team, map, window)
    player_maps: dict[tuple[str, str, str, str], int]  # (team, map or "", window, player)
    catalog_teams: dict[str, tuple[int, int, int, int, bool]] = field(default_factory=dict)
    window_kinds: dict[tuple[str, str], str] = field(default_factory=dict)
    season_events: dict[tuple[str, str], set[str]] = field(default_factory=dict)
    members: dict[tuple[str, str], frozenset[str]] = field(default_factory=dict)  # games per window
    league_windows: dict[tuple[str, str], str] = field(default_factory=dict)
    _trees: dict[str, WindowTree] = field(
        default_factory=dict, init=False, compare=False, repr=False
    )

    # one team's window tree, built once; a KeptUnits is not mutated after construction
    def tree(self, team: str) -> WindowTree:
        if (found := self._trees.get(team)) is None:
            found = self._trees[team] = window_tree(
                team, self.window_kinds, self.season_events, self.members
            )
        return found

    @classmethod
    def of(cls, conn: Connection) -> KeptUnits:
        found = [*kept_rows.windows(conn), *kept_rows.opponent_windows(conn)]
        games = Counter((k.team, k.map, k.window) for k in found)
        played: dict[tuple[str, str, str, str], set[str]] = {}
        for team, game, m, w, player in kept_rows.kept_players(conn):
            for mm in (m, ""):
                played.setdefault((team, mm, w, player), set()).add(game)
        player_maps = {key: len(g) for key, g in played.items()}
        team_games: dict[str, list[kept_rows.KeptGame]] = {}
        for game in kept_rows.team_games(conn):
            team_games.setdefault(game.team, []).append(game)
        team_series: dict[str, list[bool | None]] = {}
        for team, _, _, won, _ in kept_rows.team_series(conn):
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
        for team, game, _, window, kind in kept_rows.window_membership(conn):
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
        league_windows = {
            (team, window): rows.league_window(conn, team, window) for team, window in window_kinds
        }
        return cls(
            {k.window for k in found},
            dict(games),
            player_maps,
            catalog_teams,
            window_kinds,
            season_events,
            {key: frozenset(found) for key, found in games_of.items()},
            league_windows,
        )
