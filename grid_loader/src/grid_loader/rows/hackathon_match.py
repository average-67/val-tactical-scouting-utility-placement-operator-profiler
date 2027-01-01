import math
from typing import TYPE_CHECKING, NamedTuple

from grid_loader.read.feed import casts
from grid_loader.read.feed import events as feeds
from grid_loader.read.feed.map_view import MapView
from grid_loader.read.models import Round, RoundTeam
from grid_loader.read.sources import final_state
from grid_loader.read.sources.open_access import SIDES
from grid_loader.rows.lists import profiles, weapon_kinds
from grid_loader.rows.matches import veto_rows
from grid_loader.rows.rounds import round_rows
from grid_loader.rows.timeline import Timeline, clock

if TYPE_CHECKING:
    from pathlib import Path

    from grid_loader.read.feed.events import RoundFeed
    from grid_loader.read.models import Game, Json, PlayerRound
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows

WIN_TYPES = {
    "opponentEliminated": "elimination",
    "bombDefused": "defuse",
    feeds.EXPLOSION: "explosion",
    "timeExpired": "time",
}


class Job(NamedTuple):
    feed: Path
    casts: Path | None
    match_id: int
    games: list[Game]
    ids: Ids


def read(job: Job) -> tuple[list[Game], list[Rows]]:
    abilities = profiles("abilities")
    feed = feeds.read(job.feed, frozenset(abilities["ultimates"]))
    finals = {game["id"]: game for game in feed.last_state.get("games") or []}
    thrown = casts.read(job.casts) if job.casts else []
    setups = frozenset(abilities["setups"])
    maps, kinds = profiles("maps")["maps"], weapon_kinds()
    rows = [veto_rows(job.match_id, feed.veto_steps, job.ids)]
    for game in job.games:
        timeline = Timeline(game, feed, MapView.of(maps[game.map]), job.ids, setups)
        game.best_of = final_state.best_of(feed.last_state.get("format"))
        _fill(game, timeline.rounds, finals.get(game.grid_id) or {})
        rows += [round_rows(game, job.ids, kinds), timeline.rows(thrown)]
        game.rounds = []
    return job.games, rows


def _fill(game: Game, rounds: list[RoundFeed], final: Json) -> None:
    teams = {t["id"]: t for t in final.get("teams") or []}
    players = {
        p["id"]: p
        for t in teams.values()
        for p in t.get("players") or []
        if final_state.has_character(p)
    }
    for team in game.teams:
        if sent := teams.get(team.grid_id):
            team.numbers, team.stats = final_state.team_numbers(sent), final_state.stats(sent)
    for player in game.players:
        if sent := players.get(player.grid_id):
            player.numbers = final_state.player_numbers(sent)
            player.stats = final_state.stats(sent)
    game.assists = final_state.assists(list(players.values()))
    game.seconds = math.floor(sum(map(_seconds, rounds)) + 0.5) or None
    played = final_state.player_rounds(final)
    game.rounds = [_round(found, played.get(found.number, [])) for found in rounds]


def _seconds(found: RoundFeed) -> float:
    if found.live_at is None or found.ended_at is None:
        return 0
    return round(found.live_at - found.started_at, 2) + clock(found.ended_at, found)


def _round(found: RoundFeed, players: list[PlayerRound]) -> Round:
    winner = found.win.team if found.win and found.win.team in found.sides else None
    return Round(
        number=found.number,
        teams={
            team: RoundTeam(side if side in SIDES else None, winner == team if winner else None)
            for team, side in found.sides.items()
        },
        players=[p._replace(loadout=found.loadouts.get(p.player)) for p in players],
        win_type=WIN_TYPES.get(found.win.win_type) if found.win and winner else None,
        is_after_timeout=bool(found.timeouts),
        decided_at=None if found.won_at is None else clock(found.won_at, found),
        ended_at=None if found.ended_at is None else clock(found.ended_at, found),
    )
