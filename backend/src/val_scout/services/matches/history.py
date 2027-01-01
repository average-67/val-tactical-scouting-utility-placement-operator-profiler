from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.agents.abilities import NOT_UTILITY
from val_scout.core.numbers.evidence import Share
from val_scout.core.rules import TOP_ABILITIES_PER_MAP
from val_scout.dao.reads.events import casts, loadouts
from val_scout.dao.reads.games import games, games_of, seats, tracked_teams, window_games
from val_scout.dao.reads.rounds import veto_steps
from val_scout.dao.store import kept
from val_scout.schemas.common import GameRef
from val_scout.schemas.enums import HistoryHow, VetoAction, VetoWho, Weapon
from val_scout.schemas.matches.history import (
    HistoryMap,
    HistoryOut,
    HistorySeries,
    HistoryVeto,
    MapUtility,
)
from val_scout.services.fights import fights
from val_scout.services.rounds import round_strip

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store
    from val_scout.schemas.map.spots import SpotsOut
    from val_scout.services.matches.slices import Slice


@kept
def series_keys(store: Store) -> dict[int, str]:
    tracked = tracked_teams(store)
    out: dict[int, str] = {}
    taken: Counter[str] = Counter()
    for g in games(store):
        if g.series not in out and tracked.keys() >= {*g.teams}:
            base = "-".join((g.day, *sorted(g.teams)))
            taken[base] += 1
            out[g.series] = base if taken[base] == 1 else f"{base}-{taken[base]}"
    return out


@kept
def first_games(store: Store) -> dict[str, Game]:
    found: dict[str, Game] = {}
    keys = series_keys(store)
    for g in games(store):
        if g.series in keys:
            found.setdefault(keys[g.series], g)
    return found


def game_ref(g: Game, team: str) -> GameRef:
    return GameRef(date=g.day, opponent=g.opponent(team), game_number=g.game_number)


def _who(team: str, by: str | None, action: str) -> VetoWho:
    if action == VetoAction.decider:
        return VetoWho.both
    return VetoWho.team if by == team else VetoWho.opponent


def _veto(store: Store, series: int, team: str) -> list[HistoryVeto]:
    return [
        HistoryVeto(step=i, who=_who(team, by, action), kind=VetoAction(action), map=m)
        for i, (by, action, m) in enumerate(veto_steps(store).get(series, ()), 1)
    ]


def _picked_by(veto: list[HistoryVeto], map_name: str) -> VetoWho | None:
    return next((s.who for s in veto if s.map == map_name and s.kind != VetoAction.ban), None)


def agents(store: Store, g: Game, team: str) -> list[str]:
    return sorted({x.agent for x in seats(store).get((g.game, team), ()) if x.agent})


def _utility(store: Store, g: Game, team: str, played: int) -> list[MapUtility]:
    agent_of = {x.player: x.agent or "" for x in seats(store).get((g.game, team), ())}
    count: Counter[str] = Counter()
    rounds: dict[str, set[int]] = defaultdict(set)
    by: dict[str, set[str]] = defaultdict(set)
    for c in casts(store, g.map).get((g.game, team), ()):
        if c.ability not in NOT_UTILITY:
            count[c.ability] += 1
            rounds[c.ability].add(c.round)
            by[c.ability].add(agent_of[c.player])
    top = sorted(count, key=lambda a: (-count[a], -len(rounds[a]), a))[:TOP_ABILITIES_PER_MAP]
    return [
        MapUtility(
            ability=a,
            agent=min(by[a]),
            casts=count[a],
            rounds=Share(count=len(rounds[a]), total=played),
        )
        for a in top
    ]


@kept
def _map(store: Store, game: Game, team: str) -> HistoryMap:
    strip = round_strip.strip(store, game, team)
    won, lost = game.rounds_won(team), game.rounds_lost(team)
    return HistoryMap(
        game_number=game.game_number,
        date=game.day,
        map=game.map,
        detail=game.detail,
        won=game.winner == team,
        score=Share(count=won, total=won + lost),
        picked_by=_picked_by(_veto(store, game.series, team), game.map),
        agents=agents(store, game, team),
        their_agents=agents(store, game, game.opponent(team)),
        rounds=strip,
        players=fights.map_players(store, game.game, team),
        duels=fights.map_duels(store, game.game, team),
        utility=_utility(store, game, team, len(strip)),
    )


class Who(NamedTuple):
    agent: str | None = None
    how: HistoryHow | None = None
    weapon: Weapon = Weapon.operator


EVERY_AGENT = Who()


def _has_agent(store: Store, g: Game, team: str, who: Who) -> bool:
    if who.agent is None:
        return True
    if who.how == HistoryHow.held:
        found = loadouts(store).get((g.game, team), ())
        return any(x.weapon == who.weapon and x.agent == who.agent for x in found)
    sides = (team,) if who.how else g.teams
    return any(who.agent in agents(store, g, side) for side in sides)


def spot_games(found: SpotsOut, spot: int | None, ability: str | None) -> frozenset[GameRef]:
    if spot is None:
        return frozenset(g for a in found.abilities if a.ability == ability for g in a.games)
    return frozenset(
        g for s in found.spots if s.cell == spot and ability in (None, s.ability) for g in s.games
    )


def _score(results: Iterable[bool | None]) -> Share:
    known = [won for won in results if won is not None]
    return Share(count=sum(known), total=len(known))


def _won(score: Share) -> bool | None:
    lost = score.total - score.count
    return None if score.count == lost else score.count > lost


def _series(store: Store, team: str, played: list[Game], listed: list[Game]) -> HistorySeries:
    first, score = played[0], _score(g.winner == team for g in played)
    return HistorySeries(
        key=series_keys(store)[first.series],
        date=first.day,
        event=first.event,
        stage=first.stage,
        best_of=first.best_of,
        opponent=first.opponent(team),
        score=score,
        won=_won(score),
        replay=False,
        review=False,
        veto=_veto(store, first.series, team),
        games=[_map(store, g, team) for g in listed],
    )


def build(
    store: Store,
    s: Slice,
    who: Who = EVERY_AGENT,
    refs: Collection[GameRef] | None = None,
) -> HistoryOut | None:
    keys = series_keys(store)
    mine = [g for g in window_games(store, s.window) if s.team in g.teams and g.series in keys]
    if not mine:
        return None
    matches = []
    for _, found in groupby(sorted(mine, key=lambda g: g.series), key=lambda g: g.series):
        played = sorted(found, key=lambda g: g.game_number)
        listed = [
            g
            for g in played
            if s.map in (None, g.map)
            and s.keeps(g, s.team)
            and _has_agent(store, g, s.team, who)
            and (refs is None or game_ref(g, s.team) in refs)
        ]
        if listed:
            matches.append(_series(store, s.team, played, listed))
    return HistoryOut(
        record=_score(m.won for match in matches for m in match.games),
        matches=sorted(matches, key=lambda m: (m.date, m.key), reverse=True),
    )


def newest_refs(store: Store, team: str, found: Collection[int], shown: int) -> list[GameRef]:
    refs = {game_ref(g, team) for g in games_of(store)[team] if g.game in found}
    ranked = sorted(refs, key=lambda r: (r.date, r.opponent, r.game_number), reverse=True)
    return ranked[:shown]
