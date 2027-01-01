import csv
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime
from typing import TYPE_CHECKING, NamedTuple

from grid_loader.read.models import Game, Listing, Player, Team
from grid_loader.read.names import event_name, tournament_name
from grid_loader.read.sources.final_state import NO_AGENT
from grid_loader.read.sources.open_access import SIDES
from grid_loader.settings import TITLE

if TYPE_CHECKING:
    from pathlib import Path

type Row = dict[str, str]


class WrongMatch(NamedTuple):
    listing: Listing
    scores: tuple[int, ...]


@dataclass(frozen=True, slots=True)
class Lists:
    games: list[Game]
    feeds: dict[str, Path]
    casts: dict[str, Path]
    groups: dict[str, str]
    wrong: dict[str, WrongMatch]

    @property
    def teams(self) -> frozenset[str]:
        return frozenset(t.grid_id for g in self.games for t in g.teams)


def read(folder: Path) -> Lists:
    matches = {row["series_id"]: row for row in _rows(folder / TITLE / "series.csv")}
    games = _ours(folder / "meta/games.csv")
    valid = [g for g in games if g["session_valid"] == "True" and g["series_id"] in matches]
    players: dict[str, list[Player]] = defaultdict(list)
    for row in _ours(folder / "meta/rosters.csv"):
        if row["participation_status"] == "active":
            players[row["game_id"]].append(_player(row))
    found = [_game(g, matches[g["series_id"]], players[g["game_id"]]) for g in valid]
    played = {g.match for g in found}
    return Lists(
        games=sorted(found, key=lambda g: (g.started_at, g.number)),
        feeds={sid: folder / row["file"] for sid, row in matches.items()},
        casts={
            sid: folder / row["ability_supplement"]
            for sid, row in matches.items()
            if row["ability_supplement"]
        },
        groups=_groups(_ours(folder / "meta/tournaments.csv"), matches),
        wrong=_wrong([g for g in games if g["session_valid"] != "True"], matches, played),
    )


def _rows(path: Path) -> list[Row]:
    with path.open(newline="", encoding="utf-8") as lines:
        return list(csv.DictReader(lines))


def _ours(path: Path) -> list[Row]:
    return [row for row in _rows(path) if row["title"] == TITLE]


def _game(game: Row, match: Row, players: list[Player]) -> Game:
    return Game(
        grid_id=game["game_id"],
        match=game["series_id"],
        number=int(game["game_number"]),
        event=event_name(match["event"]),
        stage=match["stage"] or None,
        map=game["map"],
        patch=game["patch"] or None,
        started_at=datetime.fromisoformat(game["started_at"]),
        is_hackathon=True,
        teams=[_team(game, place) for place in ("team1", "team2")],
        players=players,
    )


def _team(game: Row, place: str) -> Team:
    team, side = game[f"{place}_id"], game[f"{place}_side"]
    return Team(
        grid_id=team,
        name=game[f"{place}_name"],
        side=side if side in SIDES else None,
        is_winner=team == game["winner_team_id"],
        rounds_won=int(game[f"{place}_score"]),
    )


def _player(row: Row) -> Player:
    agent = row["character_name"].replace("/", "").lower()
    return Player(
        grid_id=row["player_id"],
        team=row["team_id"],
        name=row["player_name"] or None,
        agent=None if agent in {"", NO_AGENT.lower()} else agent,
    )


def _groups(tournaments: list[Row], matches: dict[str, Row]) -> dict[str, str]:
    stages: dict[tuple[str, str | None], set[str | None]] = defaultdict(set)
    for row in tournaments:
        event, stage, group = tournament_name(row["tournament_name"])
        stages[event, stage].add(group)
    found = {}
    for sid, row in matches.items():
        groups = stages.get((event_name(row["event"]), row["stage"]), set())
        if len(groups) == 1 and (group := next(iter(groups))):
            found[sid] = group
    return found


def _wrong(games: list[Row], matches: dict[str, Row], played: set[str]) -> dict[str, WrongMatch]:
    by_match: dict[str, dict[str, Row]] = defaultdict(dict)
    for game in games:
        if game["series_id"] not in played:
            by_match[game["series_id"]][game["game_id"]] = game
    found = {}
    for sid, wrong in by_match.items():
        first, match = next(iter(wrong.values())), matches[sid]
        teams = first["team1_id"], first["team2_id"]
        winners = [g["winner_team_id"] for g in wrong.values()]
        listing = Listing(
            event=event_name(match["event"]),
            stage=match["stage"] or None,
            group=None,
            best_of=None,
            starts_at=datetime.fromisoformat(match["scheduled_start"]),
            teams=teams,
        )
        found[sid] = WrongMatch(listing, tuple(winners.count(team) for team in teams))
    return found
