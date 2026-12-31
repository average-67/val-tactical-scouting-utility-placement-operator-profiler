from collections import defaultdict
from dataclasses import dataclass, replace
from typing import TYPE_CHECKING

from grid_loader.read.names import league_of
from grid_loader.rows.identity import academy, is_academy
from grid_loader.rows.lists import profiles
from grid_loader.rows.tables import MatchRow, VetoStepRow
from grid_loader.settings import OPPONENTS_SINCE

if TYPE_CHECKING:
    from datetime import datetime

    from grid_loader.read.models import Game, Listing, State, VetoStep
    from grid_loader.read.sources.hackathon import WrongMatch
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows


TEAMS = 2


@dataclass(frozen=True, slots=True)
class Match:
    grid_id: str
    event: str
    stage: str | None
    group: str | None
    best_of: int | None
    started_at: datetime
    scores: dict[str, int | None]
    status: str = "played"
    reason: str | None = None


@dataclass(frozen=True, slots=True)
class Scope:
    known: frozenset[str]
    ours: frozenset[str]
    near: frozenset[str]

    def has(self, listing: Listing) -> bool:
        wanted = self.near if listing.starts_at >= OPPONENTS_SINCE else self.ours
        teams = set(listing.teams)
        return len(teams) == TEAMS and teams <= self.known and not wanted.isdisjoint(teams)


def met(games: list[Game], ours: frozenset[str]) -> frozenset[str]:
    recent = [g.team_ids for g in games if g.started_at >= OPPONENTS_SINCE and ours & g.team_ids]
    return ours.union(*recent)


def played(games: list[Game], groups: dict[str, str | None]) -> list[Match]:
    by_match: dict[str, list[Game]] = defaultdict(list)
    for game in games:
        by_match[game.match].append(game)
    found = []
    for sid, all_games in by_match.items():
        first = min(all_games, key=lambda g: g.number)
        winners = [t.grid_id for g in all_games for t in g.teams if t.is_winner]
        found.append(
            Match(
                grid_id=sid,
                event=first.event,
                stage=first.stage,
                group=groups.get(sid),
                best_of=first.best_of,
                started_at=min(g.started_at for g in all_games),
                scores={t.grid_id: winners.count(t.grid_id) for t in first.teams},
            )
        )
    return found


def without_games(
    listings: dict[str, Listing],
    states: dict[str, State | None],
    scope: Scope,
    checked_at: datetime,
    leagues: set[str],
) -> dict[str, Match]:
    found = {}
    for sid, listing in listings.items():
        if league_of(listing.event) not in leagues or not scope.has(listing):
            continue
        if listing.starts_at > checked_at:
            nobody = dict.fromkeys(listing.teams)
            found[sid] = _unplayed(sid, listing, nobody, "planned", None)
            continue
        state = states.get(sid)
        if state and _is_of_academy(state, scope.known):
            continue
        has_score = state is not None and (state.has_numbers or any(state.scores.values()))
        scores = {t: state.scores.get(t) if state and has_score else None for t in listing.teams}
        found[sid] = _unplayed(sid, listing, scores, "excluded", _reason(state))
    return found


def marked_wrong(
    wrong: dict[str, WrongMatch], listed: dict[str, Match], known: frozenset[str], leagues: set[str]
) -> dict[str, Match]:
    found = {}
    for sid, (listing, won) in wrong.items():
        if known.issuperset(listing.teams) and league_of(listing.event) in leagues:
            scores: dict[str, int | None] = dict(zip(listing.teams, won, strict=True))
            match = _unplayed(sid, listing, scores, "excluded", "marked as wrong by GRID")
            found[sid] = replace(match, best_of=listed[sid].best_of) if sid in listed else match
    return found


def match_row(
    match: Match, ids: dict[str, int], tournaments: dict[str, int], teams: dict[str, int]
) -> MatchRow | None:
    scores = {teams[team]: score for team, score in match.scores.items()}
    if len(scores) != TEAMS:
        return None
    first, second = sorted(scores)
    return MatchRow(
        id=ids[match.grid_id],
        tournament_id=tournaments[match.event],
        stage=match.stage,
        group_name=match.group,
        best_of=match.best_of,
        started_at=match.started_at,
        team_1_id=first,
        team_2_id=second,
        status=match.status,
        team_1_score=scores[first],
        team_2_score=scores[second],
        excluded_reason=match.reason,
    )


def veto_rows(match_id: int, steps: list[VetoStep], ids: Ids) -> Rows:
    aliases = profiles("maps")["aliases"]
    named = [(step, aliases.get(step.map.lower(), step.map.lower())) for step in steps]
    return {
        VetoStepRow: [
            VetoStepRow(match_id, s.number, s.action, ids.teams.get(s.team or ""), ids.maps[name])
            for s, name in named
            if name in ids.maps
        ]
    }


def _is_of_academy(state: State, known: frozenset[str]) -> bool:
    return any(is_academy(name) and academy(team) in known for team, name in state.names.items())


def _reason(state: State | None) -> str:
    if state is None or not state.has_numbers:
        return "no game data"
    if not state.is_valid:
        return "marked as wrong by GRID"
    return "missing here" if state.is_finished else "not finished"


def _unplayed(
    sid: str, listing: Listing, scores: dict[str, int | None], status: str, reason: str | None
) -> Match:
    return Match(
        grid_id=sid,
        event=listing.event,
        stage=listing.stage,
        group=listing.group,
        best_of=listing.best_of,
        started_at=listing.starts_at,
        scores=scores,
        status=status,
        reason=reason,
    )
