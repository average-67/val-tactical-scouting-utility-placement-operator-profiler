import re
from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from grid_loader.read.names import league_of, slug

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Mapping
    from datetime import datetime

    from grid_loader.read.models import Game

NOBODY = "Stand-in"
ACCOUNT = re.compile(r"(player|bot|esub|username)\s*\d*", re.IGNORECASE)
ACCOUNTS = {
    ("G2 Esports", "Player 1"): "BABYBAY",
    ("FlyQuest RED", "BOT9"): "Bob",
    ("YFP X", "BOT8"): "scaryshark",
}
OLD_ID_LENGTH = 36
WOMEN_LEAGUES, WOMEN_TEAM = "Game Changers", " GC"
ACADEMY = " academy"


@dataclass(slots=True)
class SeenTeam:
    grid_id: str
    name: str
    first: datetime
    last: datetime
    is_tracked: bool
    is_women: bool


def seen_teams(games: list[Game]) -> dict[str, SeenTeam]:
    found: dict[str, SeenTeam] = {}
    for game in sorted(games, key=lambda g: g.started_at):
        at, is_women = game.started_at, league_of(game.event).startswith(WOMEN_LEAGUES)
        for team in game.teams:
            seen = found.setdefault(
                team.grid_id, SeenTeam(team.grid_id, "", at, at, is_tracked=False, is_women=True)
            )
            seen.name, seen.last = team.name or seen.name, at
            seen.is_tracked |= game.is_hackathon
            seen.is_women &= is_women
    clubs = [{t.name for t in found.values() if t.is_women is women} for women in (True, False)]
    for team in found.values():
        if team.name in clubs[0] & clubs[1]:
            team.name = team.name.removesuffix(WOMEN_TEAM) + WOMEN_TEAM * team.is_women
    return found


def academy(team: str) -> str:
    return f"{team}-academy"


def is_academy(name: str) -> bool:
    return name.lower().endswith(ACADEMY)


def split_academies(games: list[Game], known: Collection[str] = ()) -> None:
    latest = {
        team.grid_id: team.name or ""
        for game in sorted(games, key=lambda g: g.started_at)
        for team in game.teams
    }
    for game in games:
        for team in game.teams:
            grew_up = not is_academy(latest[team.grid_id]) or academy(team.grid_id) in known
            if is_academy(team.name or "") and grew_up:
                for player in game.players:
                    if player.team == team.grid_id:
                        player.team = academy(team.grid_id)
                for played in game.rounds:
                    played.teams[academy(team.grid_id)] = played.teams.pop(team.grid_id)
                team.grid_id = academy(team.grid_id)


def real_names(games: list[Game], team_names: Mapping[str, str]) -> None:
    for game in games:
        for team in game.teams:
            name = (team.name or "").strip()
            team.name = team_names.get(name, name)
        teams = {t.grid_id: t.name for t in game.teams}
        for player in game.players:
            name = (player.name or "").strip()
            if len(player.grid_id) == OLD_ID_LENGTH:
                name = re.sub(r"^[A-Za-z0-9]+ ", "", name)
            real = ACCOUNTS.get((teams[player.team] or "", name))
            player.name = real or (NOBODY if ACCOUNT.fullmatch(name) else name or None)


def squads(teams: dict[str, SeenTeam]) -> dict[str, str]:
    last_days: dict[str, list[datetime]] = defaultdict(list)
    found = {}
    for same in sorted(
        _one_name_of_ours(teams), key=lambda x: min((t.first, t.grid_id) for t in x)
    ):
        first, last = min(t.first for t in same), max(t.last for t in same)
        club = _club(same[0])
        until = last_days[club]
        squad = next((i for i, day in enumerate(until) if day < first), len(until))
        until[squad : squad + 1] = [last]
        found |= {t.grid_id: f"{club} {squad}" if squad else club for t in same}
    return found


def same_players(games: list[Game], teams: Mapping[str, str]) -> dict[str, str]:
    called: dict[tuple[str, str], list[str]] = defaultdict(list)
    played: dict[str, set[str]] = defaultdict(set)
    for game in games:
        for player in game.players:
            played[player.grid_id].add(game.grid_id)
            handle = re.sub(r"\d+$", "", (player.name or "").casefold())
            same = called[teams[player.team], handle]
            if handle and player.name != NOBODY and player.grid_id not in same:
                same.append(player.grid_id)
    first = {player: player for player in played}
    for ids in called.values():
        for player in ids[1:]:
            keep = first[ids[0]]
            if first[player] == player != keep and played[player].isdisjoint(played[keep]):
                first |= {other: keep for other, kept in first.items() if kept == player}
                played[keep] |= played[player]
    return first | _of_old_ids(games, first)


def left_alone(grid_ids: Iterable[str], known: dict[str, int]) -> dict[str, str]:
    return {x: f"#{known[x]}" if x in known else f"+{x}" for x in grid_ids}


def _of_old_ids(games: list[Game], first: dict[str, str]) -> dict[str, str]:
    today: dict[str, set[str]] = defaultdict(set)
    old: dict[str, str] = {}
    for player in (p for game in games for p in game.players):
        name = (player.name or NOBODY).lower()
        if name == NOBODY.lower():
            continue
        if len(player.grid_id) == OLD_ID_LENGTH:
            old[player.grid_id] = name
        else:
            today[name].add(first[player.grid_id])
    return {
        player: next(iter(today[name]))
        for player, name in old.items()
        if len(today.get(name, ())) == 1
    }


def _one_name_of_ours(teams: dict[str, SeenTeam]) -> Iterable[list[SeenTeam]]:
    found: dict[tuple[str, str], list[SeenTeam]] = defaultdict(list)
    for team in teams.values():
        found[_club(team), "" if team.is_tracked else team.grid_id].append(team)
    return found.values()


def _club(team: SeenTeam) -> str:
    return slug(team.name) or team.name
