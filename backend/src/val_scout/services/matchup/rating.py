import math
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.rating import Ratings, Result, rated
from val_scout.dao.reads.games import games
from val_scout.dao.store import kept
from val_scout.schemas.enums import AccuracyKind
from val_scout.schemas.matchup.rating import WinEstimate

if TYPE_CHECKING:
    from val_scout.dao.store import Store


@kept
def map_results(store: Store) -> list[Result]:
    return [
        Result(
            game=g.game,
            series=g.series,
            started_at=g.started_at,
            first=g.team_1,
            second=g.team_2,
            first_won=g.winner == g.team_1,
            season=g.season,
            map=g.map,
            margin=(g.rounds_1 - g.rounds_2) / (g.rounds_1 + g.rounds_2),
            fits=g.detail,
        )
        for g in games(store)
    ]


@kept
def ratings(store: Store) -> Ratings:
    return rated(map_results(store))


def chance(store: Store, first: str, second: str) -> WinEstimate | None:
    found = ratings(store)
    if not {first, second} <= found.games.keys():
        return None
    ready = found.ready(first, second)
    return WinEstimate(
        chance=math.floor(found.p_first(first, second) * 100 + 0.5),
        kind=AccuracyKind.win_estimate if ready else AccuracyKind.win_estimate_under_ready,
        records={
            team: Share(count=found.wins[team], total=found.games[team]) for team in (first, second)
        },
    )
