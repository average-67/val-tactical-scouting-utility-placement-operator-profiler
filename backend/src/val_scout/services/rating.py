import math
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.core.rating import Fit, Ratings, rated
from val_scout.dao.build_reads import results as result_reads
from val_scout.schemas.enums import AccuracyKind
from val_scout.schemas.rating import RatingFitOut, RatingOut, WinEstimate
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection


# rounds won minus lost by the first team, as a share of the map's rounds; a map with no score
# counts by its winner alone
def _margin(own: int | None, other: int | None, *, won: bool) -> float:
    rounds = (own or 0) + (other or 0)
    return ((own or 0) - (other or 0)) / rounds if rounds else (1.0 if won else -1.0)


def map_results(conn: Connection) -> list[dict]:
    return [
        {
            "game": game,
            "series": series,
            "started_at": at,
            "first": first,
            "second": second,
            "winner": winner,
            "season": int(season or 0),
            "map": name,
            "margin": _margin(own, other, won=winner == first),
            "fits": fits,
        }
        for game, series, at, first, second, winner, season, name, own, other, fits in (
            result_reads.map_results(conn)
        )
    ]


def build(conn: Connection) -> tuple[RatingFitOut, dict[str, RatingOut]]:
    ratings = rated(map_results(conn))
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    teams = {
        slugs[t]: RatingOut(
            rating=round(ratings.rating[t], 1), played=ratings.games[t], won=ratings.wins[t]
        )
        for t in sorted(ratings.games)
        if t in slugs
    }
    fit = RatingFitOut(scale=ratings.fit.scale)
    return fit, teams


def chance(
    first: RatingOut, second: RatingOut, fit: RatingFitOut, slugs: tuple[str, str]
) -> WinEstimate:
    ratings = Ratings.stored(
        [
            (slug, found.rating, found.played, found.won)
            for slug, found in zip(slugs, (first, second), strict=True)
        ],
        Fit(fit.scale),
    )
    p = round(ratings.p_first(*slugs), 3)
    ready = ratings.ready(*slugs)
    return WinEstimate(
        chance=math.floor(p * 100 + 0.5),  # half up, as the app always showed it
        kind=AccuracyKind.win_estimate if ready else AccuracyKind.win_estimate_under_ready,
        records={
            slug: Share(count=found.won, total=found.played)
            for slug, found in zip(slugs, (first, second), strict=True)
        },
    )


def from_answers(read: Callable[[str], object], team: str, opponent: str) -> WinEstimate | None:
    first, second, fit = read(team), read(opponent), read("")
    if first is None or second is None or fit is None:
        return None
    return chance(
        RatingOut.model_validate(first),
        RatingOut.model_validate(second),
        RatingFitOut.model_validate(fit),
        (team, opponent),
    )
