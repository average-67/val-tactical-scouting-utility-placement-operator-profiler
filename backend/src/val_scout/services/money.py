from collections import Counter, defaultdict
from functools import cache
from itertools import chain
from math import fsum, sqrt
from operator import attrgetter, itemgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import THIN
from val_scout.core.order import ranked
from val_scout.core.rules import (
    HALF_ROUNDS,
    MONEY_ERRORS,
    MONEY_FROM,
    MONEY_TO,
    REGULATION_ROUNDS,
)
from val_scout.dao.build_reads import money as money_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.money import Credits, LeagueCredits, Money, MoneyLeague
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from sqlalchemy import Connection


class Purse(NamedTuple):
    rounds: list[int]
    gear: list[int]
    left: list[int]


class Played(NamedTuple):
    game: str
    team: str
    map: str
    competition: str


class Group(NamedTuple):
    maps: list[list[Purse]]
    total: Purse


type Of = Callable[[Purse], list[int]]
type PerGame = dict[tuple[str, str], Purse]

GEAR: Of = attrgetter("gear")
LEFT: Of = attrgetter("left")
SIDES = (None, Side.attacker, Side.defender)
MIDDLE = [r for r in range(REGULATION_ROUNDS) if MONEY_FROM <= r % HALF_ROUNDS + 1 <= MONEY_TO]
MIDDLE_OF = itemgetter(*MIDDLE)


def _sum(found: Iterable[Purse]) -> Purse:
    zero = Purse(*([0] * REGULATION_ROUNDS for _ in Purse._fields))
    columns = zip(zero, *found, strict=True)
    return Purse(*([sum(at) for at in zip(*c, strict=True)] for c in columns))


@per_run
@cache
def purses(conn: Connection) -> dict[Side | None, PerGame]:
    out: dict[Side | None, PerGame] = {side: defaultdict(lambda: _sum([])) for side in SIDES}
    for game, team, side, number, gear, left in money_reads.round_credits(conn):
        for key in (None, Side(side)):
            purse = out[key][game, team]
            purse.rounds[number - 1] += 1
            purse.gear[number - 1] += int(gear)
            purse.left[number - 1] += int(left)
    return {side: dict(found) for side, found in out.items()}


@per_run
@cache
def played(conn: Connection) -> dict[str, list[Played]]:
    out: dict[str, list[Played]] = defaultdict(list)
    for window, game, team, m, event in money_reads.window_games(conn, rows.kept(conn)):
        out[window].append(Played(game, team, m, rows.competition(event)))
    return dict(out)


def _group(games: Iterable[Played], per_game: PerGame) -> Group:
    maps = defaultdict(list)
    for p in games:
        if purse := per_game.get((p.game, p.team)):
            maps[p.game].append(purse)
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


def build(conn: Connection, team: str, window: str, map_name: str | None = None) -> list[Money]:
    games = played(conn).get(window, [])
    own = {p.game for p in games if p.team == team}
    home = ranked(Counter(p.competition for p in games if p.team == team), 1)
    names: list[str | None] = [None]
    if any(p.competition != home[0][0] for p in games if p.game not in own):
        names.append(home[0][0])
    on_map = [p for p in games if map_name in (None, p.map)]
    out = []
    for side, per_game in purses(conn).items():
        mine = _group((p for p in on_map if p.team == team), per_game)
        if not mine.maps:
            continue
        others = {
            name: _group(
                (p for p in on_map if p.game not in own and name in (None, p.competition)),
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
