import re
from datetime import datetime, timedelta
from typing import TYPE_CHECKING

from grid_loader.read.models import Game, Listing, Player, Round, RoundTeam, State, Team, VetoStep
from grid_loader.read.names import tournament_name
from grid_loader.read.sources import final_state

if TYPE_CHECKING:
    from collections.abc import Iterable

    from grid_loader.read.models import Json

SIDES = {"attacker", "defender"}
TEAMS, TEAM_SIZE = 2, 5
TEST = "GRID-TEST"


def listing(node: Json) -> Listing | None:
    tournament = (node.get("tournament") or {}).get("name")
    if not tournament or tournament.startswith(TEST) or not node.get("startTimeScheduled"):
        return None
    planned = re.search(r"[1-7]", (node.get("format") or {}).get("name") or "")
    return Listing(
        *tournament_name(tournament),
        best_of=int(planned[0]) if planned else None,
        starts_at=datetime.fromisoformat(node["startTimeScheduled"]),
        teams=tuple(team["baseInfo"]["id"] for team in node.get("teams") or []),
    )


def state(match: str, listed: Listing, answer: Json) -> State | None:
    found = (answer.get("data") or {}).get("seriesState")
    if not found:
        return None
    games = found.get("games") or []
    usable = bool(found.get("valid") and found.get("finished"))
    names = {t["id"]: t.get("name") or "" for t in found.get("teams") or []}
    return State(
        is_valid=bool(found.get("valid")),
        is_finished=bool(found.get("finished")),
        scores={t["id"]: t["score"] for t in found.get("teams") or []},
        names=names,
        has_numbers=any(t.get("kills") for game in games for t in game["teams"]),
        games=[
            read
            for game in games
            if usable and (read := _game(match, listed, found, game)) is not None
        ],
        vetoes=[
            _veto(step, names)
            for step in found.get("draftActions") or []
            if step["draftable"].get("name") not in SIDES
        ],
    )


def wanted(games: list[Game], ours: frozenset[str], opponents_since: datetime) -> Iterable[Game]:
    recent = [g for g in games if g.started_at >= opponents_since]
    near = ours.union(*(g.team_ids for g in recent if ours & g.team_ids))
    return (
        g
        for g in games
        if ours & g.team_ids or (g.started_at >= opponents_since and near & g.team_ids)
    )


def _game(match: str, listed: Listing, series: Json, game: Json) -> Game | None:
    teams = game.get("teams") or []
    if (
        not game.get("finished")
        or not game.get("segments")
        or len(teams) != TEAMS
        or sum(bool(t.get("won")) for t in teams) != 1
    ):
        return None
    number = game["sequenceNumber"]
    started_at = game.get("startedAt") or series.get("startedAt")
    version = (game.get("titleVersion") or {}).get("name")
    return Game(
        grid_id=game["id"],
        match=match,
        number=number,
        event=listed.event,
        stage=listed.stage,
        map=(game.get("map") or {}).get("name") or "",
        patch=".".join(version.split(".")[:2]) if version else None,
        started_at=datetime.fromisoformat(started_at)
        if started_at
        else listed.starts_at + timedelta(hours=number - 1),
        is_hackathon=False,
        teams=[_team(t) for t in teams],
        players=[_player(t, p) for t in teams for p in _played(t)],
        best_of=final_state.best_of(series.get("format")),
        rounds=_rounds(game),
        assists=final_state.assists(
            [p for t in teams for p in t.get("players") or [] if final_state.has_character(p)]
        ),
    )


def _played(team: Json) -> list[Json]:
    players = team.get("players") or []
    with_agent = [p for p in players if final_state.agent(p)]
    if len(with_agent) == TEAM_SIZE:
        return with_agent
    return [p for p in players if p.get("participationStatus") == "active"]


def _team(team: Json) -> Team:
    return Team(
        grid_id=team["id"],
        name=team.get("name"),
        side=_side(team),
        is_winner=bool(team.get("won")),
        rounds_won=team["score"],
        numbers=final_state.team_numbers(team),
        stats=final_state.stats(team),
    )


def _player(team: Json, player: Json) -> Player:
    is_known = final_state.has_character(player)
    return Player(
        grid_id=player["id"],
        team=team["id"],
        name=player.get("name"),
        agent=final_state.agent(player),
        numbers=final_state.player_numbers(player) if is_known else {},
        stats=final_state.stats(player) if is_known else None,
    )


def _rounds(game: Json) -> list[Round]:
    players = final_state.player_rounds(game)
    found = []
    for segment in sorted(game["segments"], key=lambda s: s["sequenceNumber"]):
        teams = segment.get("teams") or []
        if not segment.get("finished") or len(teams) != TEAMS:
            continue
        won = [bool(t.get("won")) for t in teams]
        found.append(
            Round(
                number=segment["sequenceNumber"],
                teams={
                    t["id"]: RoundTeam(_side(t), is_winner if any(won) else None)
                    for t, is_winner in zip(teams, won, strict=True)
                },
                players=players.get(segment["sequenceNumber"], []),
                win_type=_win_type(teams[won.index(True)], teams[won.index(False)])
                if len(set(won)) == TEAMS
                else None,
            )
        )
    return found


def _win_type(winner: Json, loser: Json) -> str | None:
    done = {o["type"] for team in (winner, loser) for o in team.get("objectives") or []}
    if final_state.DEFUSE in done:
        return "defuse"
    if "explodeBomb" in done:
        return "explosion"
    if (loser.get("deaths") or 0) >= TEAM_SIZE:
        return "elimination"
    if winner.get("side") == "defender" and final_state.PLANT not in done:
        return "time"
    return None


def _veto(step: Json, teams: dict[str, str]) -> VetoStep:
    team = step["drafter"]["id"]
    is_team = team in teams
    return VetoStep(
        number=int(step["sequenceNumber"]),
        action=step["type"] if is_team else "decider",
        team=team if is_team else None,
        map=step["draftable"].get("name") or "",
    )


def _side(team: Json) -> str | None:
    side = team.get("side")
    return side if side in SIDES else None
