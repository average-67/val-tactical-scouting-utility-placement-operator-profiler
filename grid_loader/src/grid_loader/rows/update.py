import json
import re
from bisect import bisect_right
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field, replace
from itertools import batched
from typing import TYPE_CHECKING

from grid_loader.read.names import league_of, slug
from grid_loader.rows import hackathon_match, identity, lists, matches
from grid_loader.rows.games import game_rows, numbers_in_match
from grid_loader.rows.numbers import (
    ABILITIES,
    AGENTS,
    GAMES,
    HACKATHON_MATCH,
    MAPS,
    PLAYERS,
    TEAMS,
    WEAPONS,
)
from grid_loader.rows.rounds import round_rows
from grid_loader.rows.tables import (
    LeagueRow,
    MatchRow,
    PatchRow,
    PlayerRow,
    TeamRow,
    TournamentRow,
)

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from grid_loader.read.models import Game, Listing, State
    from grid_loader.read.sources.hackathon import Lists
    from grid_loader.rows.numbers import Numbers
    from grid_loader.rows.tables import Rows

MATCH, LEAGUE, TOURNAMENT = "match", "league", "tournament"
WORKERS, GAMES_AT_ONCE = 4, 200
CATALOGS = {MAPS: "maps", AGENTS: "agents", ABILITIES: "abilities", WEAPONS: "weapons"}
KNOWN_OBJECTIVES = re.compile(
    r"(plant|explode)Bomb|captureUltimateOrb|(begin|stop)?[dD]efuseBomb|reachDefuseBombCheckpoint"
)


@dataclass(slots=True)
class Found:
    games: list[Game]
    listings: dict[str, Listing]
    states: dict[str, State | None]
    checked_at: datetime
    hackathon: Lists | None = None
    said: list[str] = field(default_factory=list)


@dataclass(slots=True)
class Before:
    patches: list[tuple[datetime, str]] = field(default_factory=list)
    team_names: frozenset[str] = frozenset()
    ours: frozenset[str] = frozenset()
    near: frozenset[str] = frozenset()


class Update:
    def __init__(
        self, found: Found, before: Before, numbers: Numbers, add: Callable[[Rows], None]
    ) -> None:
        self.found, self.before, self.numbers, self.add = found, before, numbers, add
        self.said = found.said
        self.is_full = found.hackathon is not None

    def lists(self) -> Rows:
        self._number_catalogs()
        self._leave_out_unknown()
        games = self.found.games
        identity.real_names(games, lists.profiles("teams")["names"])
        teams = identity.seen_teams(games)
        self._number_teams_and_players(teams)
        every_match = self._matches()
        self._number_matches(every_match)
        self._read_feeds()
        self._fill_patches()
        self._add_games(every_match)
        self._tell_new_objectives()
        ids, by_kind = self.numbers.ids(), self.numbers.by_kind
        return {
            TeamRow: lists.team_rows(teams, ids.teams),
            PlayerRow: lists.player_rows(games, ids.players),
            LeagueRow: lists.league_rows(
                by_kind[LEAGUE], {league_of(m.event) for m in every_match}
            ),
            TournamentRow: lists.tournament_rows(every_match, by_kind[TOURNAMENT], by_kind[LEAGUE]),
            PatchRow: lists.patch_rows(games),
            **lists.catalog_rows(ids),
        }

    def _number_catalogs(self) -> None:
        for kind, name in CATALOGS.items():
            self.numbers.assign(kind, {key: key for key in lists.profiles(name)[name]})

    def _leave_out_unknown(self) -> None:
        aliases = lists.profiles("maps")["aliases"]
        maps, agents = self.numbers.by_kind[MAPS], self.numbers.by_kind[AGENTS]
        for game in self.found.games:
            game.map = aliases.get(game.map.lower(), game.map.lower())
        played = {p.agent for g in self.found.games for p in g.players if p.agent}
        unknown_maps = {g.map for g in self.found.games} - maps.keys()
        for name in sorted(unknown_maps):
            self.said.append(
                f"UNKNOWN MAP: {name}. Its matches are left out; add it to "
                "grid_loader/data/maps.json"
            )
        for name in sorted(played - agents.keys()):
            self.said.append(
                f"UNKNOWN AGENT: {name}. Left out; add it to grid_loader/data/agents.json"
            )
        without = {g.match for g in self.found.games if g.map in unknown_maps}
        self.found.games = [g for g in self.found.games if g.match not in without]
        for game in self.found.games:
            game.players = [p for p in game.players if p.agent is None or p.agent in agents]

    def _number_teams_and_players(self, teams: dict[str, identity.SeenTeam]) -> None:
        if self.is_full:
            squads = identity.squads(teams)
            self.numbers.assign(TEAMS, squads)
            self.numbers.assign(PLAYERS, identity.same_players(self.found.games, squads))
            return
        known = {slug(name) for name in self.before.team_names}
        for team in sorted(teams.values(), key=lambda t: t.name):
            if team.grid_id not in self.numbers.by_kind[TEAMS] and slug(team.name) in known:
                self.said.append(
                    f"NEW TEAM WITH A KNOWN NAME: {team.name}. Saved as another team; "
                    "a full load decides if they are one"
                )
        players = {p.grid_id for g in self.found.games for p in g.players}
        for kind, seen in ((TEAMS, teams), (PLAYERS, players)):
            self.numbers.assign(kind, identity.left_alone(seen, self.numbers.by_kind[kind]))

    def _matches(self) -> list[matches.Match]:
        found, hackathon = self.found, self.found.hackathon
        known_leagues = lists.leagues().keys()
        seen = {league_of(g.event) for g in found.games}
        for league in sorted(seen - known_leagues):
            self.said.append(
                f"NEW LEAGUE: {league}. Saved as it is; "
                "add its tier and region to grid_loader/data/leagues.json"
            )
        groups = {sid: listing.group for sid, listing in found.listings.items()}
        ours, near = self.before.ours, self.before.near
        known = frozenset(self.numbers.by_kind[TEAMS])
        if hackathon:
            groups = hackathon.groups | groups
            ours = hackathon.teams
            near = matches.met(found.games, ours)
            known = frozenset(t.grid_id for g in found.games for t in g.teams)
        played = matches.played(found.games, groups)
        leagues = seen | known_leagues
        others = matches.without_games(
            {k: v for k, v in found.listings.items() if k not in {m.grid_id for m in played}},
            found.states,
            matches.Scope(known, ours, near),
            found.checked_at,
            leagues,
        )
        if hackathon:
            others |= matches.marked_wrong(hackathon.wrong, others, known, leagues)
        return [*played, *(replace(m, group=groups.get(m.grid_id)) for m in others.values())]

    def _number_matches(self, every_match: list[matches.Match]) -> None:
        by_kind = {
            LEAGUE: {league_of(m.event) for m in every_match},
            TOURNAMENT: {m.event for m in every_match},
            MATCH: {m.grid_id for m in every_match},
            GAMES: {g.grid_id for g in self.found.games},
        }
        for kind, seen in by_kind.items():
            self.numbers.assign(kind, {x: x for x in seen})
        if self.found.hackathon:
            self.numbers.remember(HACKATHON_MATCH, self.found.hackathon.feeds)

    def _read_feeds(self) -> None:
        if self.found.hackathon is None:
            return
        read = {}
        with ProcessPoolExecutor(WORKERS) as pool:
            for games, rows in pool.map(hackathon_match.read, self._jobs(self.found.hackathon)):
                for some in rows:
                    self.add(some)
                read |= {game.grid_id: game for game in games}
        self.found.games = [read.get(g.grid_id, g) for g in self.found.games]

    def _jobs(self, hackathon: Lists) -> list[hackathon_match.Job]:
        ids, match_ids = self.numbers.ids(), self.numbers.by_kind[MATCH]
        by_match: dict[str, list[Game]] = {}
        for game in self.found.games:
            if game.is_hackathon:
                by_match.setdefault(game.match, []).append(game)
        jobs = []
        for sid, games in by_match.items():
            own = ids._replace(
                games={g.grid_id: ids.games[g.grid_id] for g in games},
                teams={t.grid_id: ids.teams[t.grid_id] for g in games for t in g.teams},
                players={p.grid_id: ids.players[p.grid_id] for g in games for p in g.players},
            )
            feed, casts = hackathon.feeds[sid], hackathon.casts.get(sid)
            jobs.append(hackathon_match.Job(feed, casts, match_ids[sid], games, own))
        return sorted(jobs, key=lambda job: -job.feed.stat().st_size)

    def _fill_patches(self) -> None:
        games = self.found.games
        known = sorted([*self.before.patches, *((g.started_at, g.patch) for g in games if g.patch)])
        for game in games:
            if game.patch is None and not game.is_hackathon:
                before = bisect_right(known, game.started_at, key=lambda x: x[0])
                game.patch = known[before - 1][1] if before else None

    def _add_games(self, every_match: list[matches.Match]) -> None:
        ids, by_kind = self.numbers.ids(), self.numbers.by_kind
        best_of = {g.match: g.best_of for g in self.found.games}
        rows = (
            matches.match_row(
                replace(m, best_of=best_of.get(m.grid_id, m.best_of)),
                by_kind[MATCH],
                by_kind[TOURNAMENT],
                ids.teams,
            )
            for m in every_match
        )
        self.add({MatchRow: [row for row in rows if row]})
        number, kinds = numbers_in_match(self.found.games), lists.weapon_kinds()
        for games in batched(self.found.games, GAMES_AT_ONCE, strict=False):
            batch: Rows = {}
            for game in games:
                new = game_rows(game, number[game.grid_id], by_kind[MATCH][game.match], ids)
                for kind, found in (new | round_rows(game, ids, kinds)).items():
                    batch.setdefault(kind, []).extend(found)
            self.add(batch)
        for sid in {g.match for g in self.found.games if not g.is_hackathon}:
            if state := self.found.states.get(sid):
                self.add(matches.veto_rows(by_kind[MATCH][sid], state.vetoes, ids))

    def _tell_new_objectives(self) -> None:
        games: dict[str, set[str]] = {}
        for game in self.found.games:
            for team in game.teams:
                for name in json.loads(team.stats or "{}").get("objectives", {}):
                    if not KNOWN_OBJECTIVES.fullmatch(name):
                        games.setdefault(name, set()).add(game.grid_id)
        for name, where in sorted(games.items()):
            self.said.append(
                f"NEW NAME FROM GRID: {name}, in {len(where)} games. It is kept in "
                "raw.team_games; add it to grid_loader/read/final_state.py"
            )
