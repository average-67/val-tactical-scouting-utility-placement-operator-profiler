import re
from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.colour import ink_on
from val_scout.core.game import INTERNATIONAL
from val_scout.core.numbers.evidence import Share
from val_scout.dao.reads.games import games_of, team_facts
from val_scout.schemas.catalog import TeamEntry

if TYPE_CHECKING:
    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store
    from val_scout.services.live.logos import Logos

CUPS = frozenset({*INTERNATIONAL, "Game Changers Championship"})
QUALIFIER = re.compile(r"Qualifier|LCQ|Clash|Ascension")


def home_league(newest_first: list[Game]) -> str:
    home = (
        g.league for g in newest_first if g.league not in CUPS and not QUALIFIER.search(g.event)
    )
    return next(home, newest_first[0].league)


def _series_won(games: list[Game], team: str) -> Share:
    lead: Counter[int] = Counter()
    for g in games:
        lead[g.series] += 1 if g.winner == team else -1
    return Share(count=sum(ahead > 0 for ahead in lead.values()), total=len(lead))


def team_entries(store: Store, logos: Logos) -> list[TeamEntry]:
    out = []
    for team, about in team_facts(store).items():
        games = games_of(store)[team]
        season = games[-1].season
        colour = about["colour"]
        out.append(
            TeamEntry(
                slug=team,
                name=about["name"],
                tag=about["tag"] or "",
                country=about["country"],
                region=about["region"],
                colour=colour,
                ink=ink_on(colour) if colour else None,
                competition=home_league(games[::-1]),
                games=sum(g.season == season for g in games),
                season=season,
                all_games=len(games),
                series=_series_won(games, team),
                detail=any(g.detail for g in games),
                **logos.of(team),
            )
        )
    return sorted(out, key=lambda e: (-e.all_games, e.name, e.slug))
