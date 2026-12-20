from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core import callouts, minimaps
from val_scout.core.evidence import Share
from val_scout.core.review import CELL
from val_scout.dao.build_reads import history as history_reads
from val_scout.schemas.enums import Side
from val_scout.schemas.review import (
    ReviewEntry,
    ReviewIndexOut,
    ReviewLine,
    ReviewOut,
    StoredReview,
)
from val_scout.services import history, rows
from val_scout.services.ledger import Ledger, Line

if TYPE_CHECKING:
    from sqlalchemy import Connection

DATE_LENGTH = 10  # YYYY-MM-DD, the start of a series key


def _line(found: Line) -> ReviewLine:
    ability, cx, cy = found.spot
    cell = minimaps.cell_of(found.map, (cx + 0.5) * CELL, (cy + 0.5) * CELL)
    return ReviewLine(
        map=found.map,
        side=Side(found.side),
        ability=ability,
        cell=cell,
        callout=callouts.near(found.map, cell),
        history=Share(count=found.rounds, total=found.side_rounds),
        held=found.held,
        league=Share(count=found.league_x, total=found.league_n),
    )


def _series(key: str, opponent: str, found: list[Line]) -> ReviewOut:
    lines = sorted(
        (_line(f) for f in found if f.map in minimaps.MINIMAPS),
        key=lambda x: (x.map, x.side, -x.history.count, x.ability, x.cell),
    )
    guess = sum(f.league_x / f.league_n for f in found if f.map in minimaps.MINIMAPS)
    return ReviewOut(
        key=key,
        date=key[:DATE_LENGTH] if key[:4].isdigit() else "",
        opponent=opponent,
        held=Share(count=sum(x.held for x in lines), total=len(lines)),
        league=Share(count=round(guess), total=len(lines)),
        lines=lines,
    )


def build(conn: Connection) -> dict[str, StoredReview]:
    keys = history.series_keys(conn)
    slugs = {gid: slug for slug, gid in rows.team_ids(conn).items()}
    opponent = {(s, t): o for s, t, o, *_ in history_reads.series(conn)}
    found: dict[tuple[str, str], list[Line]] = defaultdict(list)
    for line in Ledger(conn, rows.units(conn)).lines():
        if line.series in keys and line.team in slugs:
            found[line.team, line.series].append(line)
    out: dict[str, list[ReviewOut]] = defaultdict(list)
    for (team, series), lines in found.items():
        rival = slugs.get(opponent.get((series, team), ""))
        if rival is not None:
            out[slugs[team]].append(_series(keys[series], rival, lines))
    return {team: StoredReview(series=shown) for team, shown in out.items()}


def index(stored: StoredReview) -> ReviewIndexOut:
    found = sorted(stored.series, key=lambda r: (r.date, r.key), reverse=True)
    return ReviewIndexOut(
        matches=[
            ReviewEntry(key=r.key, date=r.date, opponent=r.opponent, held=r.held, league=r.league)
            for r in found
        ],
    )
