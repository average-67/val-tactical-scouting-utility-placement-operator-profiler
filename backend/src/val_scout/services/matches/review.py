from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.map.callouts import near
from val_scout.core.map.minimaps import cell_of
from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.review import CELL
from val_scout.schemas.enums import Side
from val_scout.schemas.matches.review import ReviewLine, ReviewOut
from val_scout.services.matches.history import first_games, series_keys
from val_scout.services.matches.ledger import lines

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.matches.ledger import Line


def _line(found: Line) -> ReviewLine | None:
    ability, x, y = found.spot
    cell = cell_of(found.map, (x + 0.5) * CELL, (y + 0.5) * CELL)
    if cell is None:
        return None
    return ReviewLine(
        map=found.map,
        side=Side(found.side),
        ability=ability,
        cell=cell,
        callout=near(found.map, cell),
        history=Share(count=found.rounds, total=found.side_rounds),
        held=found.held,
        league=Share(count=found.league_x, total=found.league_n),
    )


def reviewed(store: Store, team: str) -> frozenset[str]:
    keys = series_keys(store)
    return frozenset(
        keys[series] for side, series in lines(store) if side == team and series in keys
    )


def build(store: Store, team: str, key: str) -> ReviewOut | None:
    first = first_games(store).get(key)
    found = lines(store).get((team, first.series)) if first else None
    if first is None or found is None:
        return None
    shown = sorted(
        filter(None, map(_line, found)),
        key=lambda x: (x.map, x.side, -x.history.count, x.ability, x.cell),
    )
    guess = sum(line.league_x / line.league_n for line in found)
    return ReviewOut(
        key=key,
        date=first.day,
        opponent=first.opponent(team),
        held=Share(count=sum(x.held for x in shown), total=len(shown)),
        league=Share(count=round(guess), total=len(shown)),
        lines=shown,
    )


def lines_held(store: Store, team: str) -> dict[str, Share]:
    held, total = Counter[str](), Counter[str]()
    for key in reviewed(store, team):
        found = build(store, team, key)
        for line in found.lines if found else []:
            held[line.map] += line.held
            total[line.map] += 1
    return {name: Share(count=held[name], total=n) for name, n in total.items()}
