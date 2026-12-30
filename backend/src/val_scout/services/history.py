from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.rules import TOP_ABILITIES_PER_MAP
from val_scout.core.windows import ALL, OPPONENT
from val_scout.dao.build_reads import history as history_reads
from val_scout.dao.build_reads import kept as kept_reads
from val_scout.dao.build_reads import vetoes as veto_reads
from val_scout.schemas.common import GameRef
from val_scout.schemas.enums import HistoryHow, VetoAction, VetoWho, Weapon
from val_scout.schemas.history import (
    HistoryMap,
    HistoryOut,
    HistoryRound,
    HistorySeries,
    HistoryVeto,
    MapUtility,
    StoredHistory,
)
from val_scout.services import fights, round_strip, rows
from val_scout.services.operator.holds import agent_maps

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from sqlalchemy import Connection, Row

    from val_scout.schemas.spots import SpotsOut

NO_DATE = "undated"
PAIR = 2


def _day(at: datetime | None) -> str:
    return at.date().isoformat() if at else ""


# series id -> `date-team-team`: the date of the first map and both slugs in alphabetical order,
# numbered from 2 when the same pair met again that day; a series of a team without a slug has none
def series_keys(conn: Connection) -> dict[str, str]:
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    teams: dict[str, set[str]] = defaultdict(set)
    first: dict[str, datetime | None] = {}
    for series, team, _, at, *_ in history_reads.series(conn):
        teams[series].add(team)
        first.setdefault(series, at)
    out: dict[str, str] = {}
    taken: dict[str, int] = defaultdict(int)
    for series, at in first.items():
        found = teams[series]
        if len(found) != PAIR or not found <= slugs.keys():
            continue
        pair = sorted(slugs[t] for t in found)
        base = f"{_day(at) or NO_DATE}-{pair[0]}-{pair[1]}"
        taken[base] += 1
        out[series] = base if taken[base] == 1 else f"{base}-{taken[base]}"
    return out


def _veto(team: str, steps: Iterable[tuple[str, str, str]]) -> list[HistoryVeto]:
    out = []
    for i, (by, action, m) in enumerate(steps, 1):
        who = (
            VetoWho.both
            if action == VetoAction.decider
            else VetoWho.team
            if by == team
            else VetoWho.opponent
        )
        out.append(HistoryVeto(step=i, who=who, kind=VetoAction(action), map=m))
    return out


def _picked_by(veto: list[HistoryVeto], m: str) -> VetoWho | None:
    return next(
        (s.who for s in veto if s.map == m and s.kind in {VetoAction.pick, VetoAction.decider}),
        None,
    )


def _windows(conn: Connection, slugs: dict[str, str]) -> dict[tuple[str, str], list[str]]:
    out: dict[tuple[str, str], list[str]] = defaultdict(list)
    for team, game, _, window, _, kind in kept_reads.kept_rows(conn, rows.kept(conn)):
        if kind != OPPONENT and team in slugs:
            out[slugs[team], game].append(window)
    return out


def _agents(conn: Connection, slugs: dict[str, str]) -> dict[tuple[str, str], set[str]]:
    out: dict[tuple[str, str], set[str]] = defaultdict(set)
    for game, team, comp in history_reads.lineups(conn, rows.units(conn)):
        if team in slugs:
            out[slugs[team], game].update(comp.split())
    return out


# the maps `last_holder` of /operator counts: (team, game) -> `<weapon>:<agent>`
def _holders(conn: Connection, slugs: dict[str, str]) -> dict[tuple[str, str], set[str]]:
    out: dict[tuple[str, str], set[str]] = defaultdict(set)
    for weapon in Weapon:
        for (team, window, map_name), agents in agent_maps(conn, weapon).items():
            if window != ALL or map_name or team not in slugs:
                continue
            for agent, maps in agents.items():
                for _, game in maps:
                    out[slugs[team], game].add(f"{weapon}:{agent}")
    return out


# game -> team -> the other team of that game
def _opponents(found: Iterable) -> dict[str, dict[str, str]]:
    sides: dict[str, dict[str, str]] = defaultdict(dict)
    for r in found:
        sides[r.game_id][r.team_id] = r.opp_id
    for by_team in sides.values():
        if len(by_team) == PAIR:
            a, b = by_team
            by_team[a], by_team[b] = b, a
    return sides


class Who(NamedTuple):
    agent: str | None = None
    how: HistoryHow | None = None
    weapon: Weapon = Weapon.operator


EVERY_AGENT = Who()


class _Maps:
    def __init__(self, conn: Connection) -> None:
        self.ids = rows.team_ids(conn)
        self.slugs = {gid: slug for slug, gid in self.ids.items()}
        self.windows = _windows(conn, self.slugs)
        self.agents = _agents(conn, self.slugs)
        self.holders = _holders(conn, self.slugs)
        self.players = fights.map_players(conn)
        self.duels = fights.map_duels(conn)
        self.casts: dict[tuple[str, str], list[Row]] = defaultdict(list)
        for r in history_reads.map_casts(conn):
            self.casts[r.team_id, r.game_id].append(r)
        self.steps: dict[str, list[tuple[str, str, str]]] = defaultdict(list)
        for series, by, action, m in veto_reads.steps(conn):
            self.steps[series].append((by, action, m))

    def map(
        self,
        team: str,
        r: Row,
        opponent: str,
        vetoed: list[HistoryVeto],
        strip: list[HistoryRound],
    ) -> HistoryMap:
        return HistoryMap(
            game_number=r.game_number or 0,
            date=_day(r.started_at),
            map=r.map,
            won=r.won,
            score=Share(count=r.score or 0, total=(r.score or 0) + (r.opp_score or 0)),
            picked_by=_picked_by(vetoed, r.map) if vetoed else None,
            agents=sorted(self.agents[team, r.game_id]),
            their_agents=sorted(self.agents[opponent, r.game_id]),
            rounds=strip,
            players=self.players.get((self.ids[team], r.game_id), []),
            duels=self.duels.get((self.ids[team], r.game_id), []),
            utility=[
                MapUtility(
                    ability=c.ability,
                    agent=c.agent,
                    casts=c.casts,
                    rounds=Share(count=c.rounds, total=len(strip)),
                )
                for c in self.casts[self.ids[team], r.game_id][:TOP_ABILITIES_PER_MAP]
            ],
        )


# `replayed`, `reviewed`: the (team, series key) /replay and /review hold
def build(
    conn: Connection, replayed: frozenset[tuple[str, str]], reviewed: frozenset[tuple[str, str]]
) -> dict[str, StoredHistory]:
    reads, keys = _Maps(conn), series_keys(conn)
    found = history_reads.maps(conn, rows.units(conn))
    sides = _opponents(found)
    team_rounds = list(history_reads.team_rounds(conn))
    chance = round_strip.chances(team_rounds)
    mine = round_strip.by_team(team_rounds)
    played: dict[tuple[str, str], list[Row]] = defaultdict(list)
    for r in found:
        both = {r.team_id, sides[r.game_id][r.team_id]} <= reads.slugs.keys()
        if both and r.series_id in keys:
            played[reads.slugs[r.team_id], r.series_id].append(r)
    out: dict[str, list[HistorySeries]] = defaultdict(list)
    stored: dict[str, dict[str, list[str]]] = defaultdict(dict)
    holders: dict[str, dict[str, list[str]]] = defaultdict(dict)
    for (team, series), maps_of in played.items():
        key, first = keys[series], maps_of[0]
        opponent = reads.slugs[sides[first.game_id][first.team_id]]
        vetoed = _veto(reads.ids[team], reads.steps.get(series, []))
        ordered = sorted(
            maps_of, key=lambda m: (m.game_number or 0, m.started_at is None, m.game_id)
        )
        for i, r in enumerate(ordered):
            stored[team][f"{key}/{i}"] = sorted(reads.windows[team, r.game_id])
            holders[team][f"{key}/{i}"] = sorted(reads.holders[team, r.game_id])
        shown = [
            reads.map(
                team,
                r,
                opponent,
                vetoed,
                round_strip.strip(
                    mine.get((r.game_id, r.team_id), []), r.game_id, r.team_id, r.opp_id, chance
                ),
            )
            for r in ordered
        ]
        out[team].append(
            _series(
                (key, first.event or "", opponent),
                shown,
                vetoed,
                ((team, key) in replayed, (team, key) in reviewed),
            )
        )
    return {
        team: StoredHistory(
            matches=sorted(matches, key=lambda m: (m.date, m.key), reverse=True),
            windows=stored[team],
            holders=holders[team],
        )
        for team, matches in out.items()
    }


# wins of the results known; an unknown winner is neither won nor lost
def _score(results: Iterable[bool | None]) -> Share:
    known = [won for won in results if won is not None]
    return Share(count=sum(known), total=len(known))


def _won(score: Share) -> bool | None:
    lost = score.total - score.count
    return None if score.count == lost else score.count > lost


def _series(
    head: tuple[str, str, str],
    maps: list[HistoryMap],
    vetoed: list[HistoryVeto],
    flags: tuple[bool, bool],
) -> HistorySeries:
    key, event, opponent = head
    replay, review = flags
    score = _score(m.won for m in maps)
    return HistorySeries(
        key=key,
        date=min((m.date for m in maps if m.date), default=""),
        event=event,
        opponent=opponent,
        score=score,
        won=_won(score),
        replay=replay,
        review=review,
        veto=vetoed,
        games=maps,
    )


def _record(matches: list[HistorySeries]) -> tuple[Share, Share]:
    return _score(m.won for s in matches for m in s.games), _score(s.won for s in matches)


# without `how` either team's agent counts; `held`: the team's player on it held the weapon
def _has_agent(m: HistoryMap, held: list[str], who: Who) -> bool:
    if who.agent is None:
        return True
    if who.how == HistoryHow.held:
        return f"{who.weapon}:{who.agent}" in held
    return who.agent in (m.agents if who.how else (*m.agents, *m.their_agents))


# a spot's maps by cell (narrowed by `ability`); with no cell, an ability's
def spot_games(found: SpotsOut, spot: int | None, ability: str | None) -> frozenset[GameRef]:
    if spot is None:
        return frozenset(g for a in found.abilities if a.ability == ability for g in a.games)
    return frozenset(
        g for s in found.spots if s.cell == spot and ability in (None, s.ability) for g in s.games
    )


# the stored history cut to a window, an opponent, a map and an agent: the window
# first, which also sets each series' score and result; the others only choose the maps listed
def cut(  # noqa: PLR0913, PLR0917 - one argument per cut, a bundle would be a type of its own
    stored: StoredHistory,
    window: str,
    opponent: str | None = None,
    map_name: str | None = None,
    who: Who = EVERY_AGENT,
    games: frozenset[GameRef] | None = None,
) -> HistoryOut:
    matches = []
    for s in stored.matches:
        inside = [
            (m, stored.holders[f"{s.key}/{i}"])
            for i, m in enumerate(s.games)
            if window in stored.windows[f"{s.key}/{i}"]
        ]
        if not inside or (opponent and s.opponent != opponent):
            continue
        score = _score(m.won for m, _ in inside)
        listed = [
            m
            for m, held in inside
            if (not map_name or m.map == map_name)
            and _has_agent(m, held, who)
            and (
                games is None
                or GameRef(date=m.date, opponent=s.opponent, game_number=m.game_number) in games
            )
        ]
        if listed:
            matches.append(
                s.model_copy(
                    update={
                        "games": listed,
                        "score": score,
                        "won": _won(score),
                        "date": min((m.date for m, _ in inside if m.date), default=""),
                    }
                )
            )
    record, series_record = _record(matches)
    return HistoryOut(
        record=record,
        series_record=series_record,
        matches=matches,
    )
