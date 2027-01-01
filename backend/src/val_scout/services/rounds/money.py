from collections import Counter, defaultdict
from itertools import chain
from math import fsum, sqrt
from operator import attrgetter, itemgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import THIN
from val_scout.core.numbers.order import ranked
from val_scout.core.rules import (
    HALF_ROUNDS,
    MONEY_ERRORS,
    MONEY_FROM,
    MONEY_TO,
    REGULATION_ROUNDS,
)
from val_scout.dao.reads.games import window_games
from val_scout.dao.reads.rounds import round_facts
from val_scout.dao.store import kept
from val_scout.schemas.enums import Side
from val_scout.schemas.rounds.money import Credits, LeagueCredits, Money, MoneyLeague

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from val_scout.dao.reads.games import Game
    from val_scout.dao.reads.rounds import RoundFact
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Pair, Slice


class Purse(NamedTuple):
    rounds: list[int]
    gear: list[int]
    left: list[int]


class Group(NamedTuple):
    maps: list[list[Purse]]
    total: Purse


type Of = Callable[[Purse], list[int]]
type PerGame = dict[Pair, Purse]

GEAR: Of = attrgetter("gear")
LEFT: Of = attrgetter("left")
SIDES = (None, Side.attacker, Side.defender)
MIDDLE = [r for r in range(REGULATION_ROUNDS) if MONEY_FROM <= r % HALF_ROUNDS + 1 <= MONEY_TO]
MIDDLE_OF = itemgetter(*MIDDLE)


def _sum(found: Iterable[Purse]) -> Purse:
    zero = [0] * REGULATION_ROUNDS
    columns = zip(Purse(zero, zero, zero), *found, strict=True)
    return Purse(*([sum(at) for at in zip(*c, strict=True)] for c in columns))


def _same_side_in_a_half(rounds: dict[int, RoundFact]) -> bool:
    first = {r.side for r in rounds.values() if r.round <= HALF_ROUNDS}
    second = {r.side for r in rounds.values() if HALF_ROUNDS < r.round <= REGULATION_ROUNDS}
    return len(first) <= 1 and len(second) <= 1


@kept
def purses(store: Store) -> dict[Side | None, PerGame]:
    facts = round_facts(store)
    mixed = {game for (game, _), rounds in facts.items() if not _same_side_in_a_half(rounds)}
    out: dict[Side | None, PerGame] = {side: {} for side in SIDES}
    for (game, team), rounds in facts.items():
        if game in mixed:
            continue
        for number, r in rounds.items():
            if number > REGULATION_ROUNDS or r.loadout is None or r.credits is None:
                continue
            for key in (None, Side(r.side)):
                purse = out[key].get((game, team))
                if purse is None:
                    purse = out[key][game, team] = _sum([])
                purse.rounds[number - 1] += 1
                purse.gear[number - 1] += r.loadout
                purse.left[number - 1] += r.credits
    return out


def _group(pairs: Iterable[Pair], per_game: PerGame) -> Group:
    maps = defaultdict(list)
    for game, team in pairs:
        if purse := per_game.get((game, team)):
            maps[game].append(purse)
    return Group([*maps.values()], _sum(chain(*maps.values())))


def _average(of: Of, league: Purse, team: Purse, at: Iterable[int]) -> int | None:
    here = [r for r in at if league.rounds[r]]
    weights = team.rounds if any(team.rounds[r] for r in here) else league.rounds
    weight = sum(weights[r] for r in here)
    if not weight:
        return None
    return round(fsum(weights[r] * of(league)[r] / league.rounds[r] for r in here) / weight)


def _variance(of: Of, maps: list[list[Purse]]) -> float:
    sums = [
        (sum(sum(MIDDLE_OF(p.rounds)) for p in both), sum(sum(MIDDLE_OF(of(p))) for p in both))
        for both in maps
    ]
    n = sum(rounds for rounds, _ in sums)
    mean = sum(amount for _, amount in sums) / n
    spread = fsum((amount - mean * rounds) ** 2 for rounds, amount in sums)
    return len(sums) / (len(sums) - 1) * spread / n**2


def _credits(of: Of, league: Purse, team: Purse) -> Credits:
    pairs = [(r, r + HALF_ROUNDS) for r in range(HALF_ROUNDS)]
    return Credits(
        by_round=[_average(of, league, team, pair) for pair in pairs],
        middle=_average(of, league, team, MIDDLE),
    )


def _beside(of: Of, team: Group, league: Group) -> LeagueCredits:
    own = _average(of, team.total, team.total, MIDDLE)
    found = _credits(of, league.total, team.total)
    clear = False
    mine = [m for m in team.maps if any(p.rounds[r] for p in m for r in MIDDLE)]
    enough = min(len(mine), len(league.maps)) >= THIN
    if enough and own is not None and found.middle is not None:
        error = sqrt(_variance(of, mine) + _variance(of, league.maps))
        clear = abs(own - found.middle) > MONEY_ERRORS * error
    return LeagueCredits(by_round=found.by_round, middle=found.middle, clear=clear)


def _leagues(played: list[Game], team: str) -> list[str | None]:
    home = ranked(Counter(g.league for g in played if team in g.teams), 1)[0][0]
    others = any(g.league != home for g in played if team not in g.teams)
    return [None, home] if others else [None]


def build(store: Store, s: Slice) -> list[Money]:
    played = window_games(store, s.window)
    names = _leagues(played, s.team)
    on_map = [g for g in played if s.map in {None, g.map}]
    out = []
    for side, per_game in purses(store).items():
        mine = _group(((g.game, s.team) for g in on_map if s.team in g.teams), per_game)
        if not mine.maps:
            continue
        others = {
            name: _group(
                (
                    (g.game, team)
                    for g in on_map
                    if s.team not in g.teams and name in {None, g.league}
                    for team in g.teams
                ),
                per_game,
            )
            for name in names
        }
        out.append(
            Money(
                side=side,
                maps=len(mine.maps),
                rounds=sum(mine.total.rounds[r] for r in MIDDLE),
                maps_by_round=[
                    sum(1 for (p,) in mine.maps if p.rounds[r] or p.rounds[r + HALF_ROUNDS])
                    for r in range(HALF_ROUNDS)
                ],
                gear=_credits(GEAR, mine.total, mine.total),
                left=_credits(LEFT, mine.total, mine.total),
                leagues=[
                    MoneyLeague(
                        name=name,
                        maps=len(league.maps),
                        gear=_beside(GEAR, mine, league),
                        left=_beside(LEFT, mine, league),
                    )
                    for name, league in others.items()
                    if name is None or len(league.maps) < len(others[None].maps)
                ],
            )
        )
    return out
