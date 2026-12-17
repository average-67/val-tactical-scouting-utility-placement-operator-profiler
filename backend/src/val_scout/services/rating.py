from typing import TYPE_CHECKING

from val_scout.core.evidence import Rate
from val_scout.core.rating import Fit, Ratings, band_of, rated
from val_scout.dao.build_reads import results as result_reads
from val_scout.schemas.enums import Unit
from val_scout.schemas.rating import RatingFitOut, RatingOut, WinEstimate
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection

    from val_scout.core.evidence import Evidence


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
        }
        for game, series, at, first, second, winner, season in result_reads.map_results(conn)
    ]


def build(
    conn: Connection, ready: tuple[Evidence, str], under_ready: tuple[Evidence, str]
) -> tuple[RatingFitOut, dict[str, RatingOut]]:
    ratings = rated(map_results(conn))
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    teams = {
        slugs[t]: RatingOut(
            rating=round(ratings.rating[t], 1), played=ratings.games[t], won=ratings.wins[t]
        )
        for t in sorted(ratings.games)
        if t in slugs
    }
    fit = RatingFitOut(
        scale=ratings.fit.scale,
        evidence=ready[0],
        test=ready[1],
        under_ready_evidence=under_ready[0],
        under_ready_test=under_ready[1],
    )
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
        evidence=fit.evidence if ready else fit.under_ready_evidence,
        test=fit.test if ready else fit.under_ready_test,
        chance=p,
        band=band_of(p),
        ready=ready,
        records={
            slug: Rate(x=found.won, n=found.played, unit=Unit.maps)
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
