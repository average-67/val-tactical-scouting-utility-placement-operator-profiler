import json
from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.floor import (
    FORBIDDEN_COLUMNS,
    MIN_CELL,
    MIN_GAMES,
)
from val_scout.core.windows import OPP
from val_scout.dao.app import AppDao
from val_scout.export.leak.answers import scan_answers
from val_scout.export.leak.payload import NOTHING, Finding, Known, centred, payload, text_verdict
from val_scout.export.leak.remainders import window_remainders

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Engine

    from val_scout.dao.app import Row
    from val_scout.export.privacy.kept import KeptUnits

JSON_TABLES = {"answers": "payload", "manifest": "value"}
CELLS = {"outline", "labels"}  # rows that need `MIN_CELL` samples
CENTRES = ("x", "y", "cx", "cy")
TEMPORAL = ("DATE", "TIME", "INTERVAL")  # DuckDB types of a date or time
TEXT = {"VARCHAR", "JSON", "BLOB"}  # a BLOB is read unpacked (`AppDao.rows`)


def _columns(
    table: str, types: dict[str, str], found: list[Row], known: Known, skip: str | None
) -> Iterator[Finding]:
    for c, kind in types.items():
        if c == skip:
            continue
        if kind.startswith(TEMPORAL):
            yield Finding(table, c, "date")
        elif kind in TEXT:
            values = {r[c] for r in found if r[c] is not None}
            rules = {rule for v in values if (rule := text_verdict(v, known))}
            yield from (Finding(table, c, rule) for rule in sorted(rules))


def _counter(table: str, columns: dict[str, str], found: list[Row]) -> Iterator[Finding]:
    def count(column_name: str, under: int) -> int:
        return sum(1 for r in found if r[column_name] is not None and r[column_name] < under)

    if "maps" in columns and (n := count("maps", MIN_GAMES)):
        yield Finding(table, f"maps in {n} rows", "one_game_group")
    # a series record (catalog_teams) of one series; 0 of 0 is allowed
    if "series" in columns and (n := sum(1 for r in found if r["series"] == 1)):
        yield Finding(table, f"series in {n} rows", "one_game_group")
    if table in CELLS and (n := count("n", MIN_CELL)):
        yield Finding(table, f"n in {n} rows", "thin_cell")
    for c in CENTRES:
        if c in columns and not all(centred(r[c]) for r in found):
            yield Finding(table, c, "fine_grid")


def _catalog_windows(found: list[Row], kept: KeptUnits) -> Iterator[Finding]:
    expected: Counter[tuple[str, str]] = Counter()
    for (team, _, window), games in kept.games.items():
        if OPP not in window:
            expected[team, window] += games
    actual = {(r["team"], r["window"]): r["games"] for r in found}
    if dict(expected) != actual:
        yield Finding("catalog_windows", "games", "catalog_counts")


def _catalog_teams(found: list[Row], kept: KeptUnits) -> Iterator[Finding]:
    expected = {team: counts[:4] for team, counts in kept.catalog_teams.items()}
    actual = {r["team"]: (r["maps"], r["wins"], r["series"], r["series_won"]) for r in found}
    if expected != actual:
        yield Finding("catalog_teams", "counts", "catalog_counts")
    hidden = {team: counts[4] for team, counts in kept.catalog_teams.items()}
    if hidden != {r["team"]: r["series_hidden"] for r in found}:
        yield Finding("catalog_teams", "series_hidden", "catalog_hidden")


# share (k, n) scans the answers of one share of the teams (every relation the scan checks stays
# inside one team) and, with k = 0, the rest: the n shares together find what one scan finds
def scan(app: Engine, known: Known = NOTHING, share: tuple[int, int] = (0, 1)) -> list[Finding]:
    dao = AppDao(app)
    catalog_window_rows: list[Row] = []
    catalog_team_rows: list[Row] = []
    out = [
        Finding(table, c, "forbidden_column")
        for table, columns in dao.types().items()
        for c in columns
        if c in FORBIDDEN_COLUMNS and share[0] == 0
    ]
    for table, types, found in dao.rows(share):
        body = JSON_TABLES.get(table)
        out += _columns(table, types, found, known, body)
        if table == "catalog_windows":
            catalog_window_rows = found
        if table == "catalog_teams":
            catalog_team_rows = found
        if table == "answers":
            out += scan_answers(found, known)
        elif body:
            first = next(iter(types))
            for r in found:
                out += payload(table, str(r[first]), json.loads(r[body]), known)
        else:
            out += _counter(table, types, found)
    if share[0] != 0:
        return out
    if known.kept:
        out += list(_catalog_windows(catalog_window_rows, known.kept))
        out += list(_catalog_teams(catalog_team_rows, known.kept))
        out += list(window_remainders(catalog_window_rows, known.kept))
    else:
        out += list(window_remainders(catalog_window_rows))
    return out
