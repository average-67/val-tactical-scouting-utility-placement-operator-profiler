import json
from typing import TYPE_CHECKING

from val_scout.core.floor import FORBIDDEN_COLUMNS
from val_scout.dao.app import AppDao
from val_scout.export.catalog_rows import OUTLINE_MIN
from val_scout.export.leak.answers import scan_answers
from val_scout.export.leak.payload import NOTHING, Finding, Known, centred, payload, text_verdict

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Engine

    from val_scout.dao.app import Row

JSON_TABLES = {"answers": "payload", "manifest": "value"}
CELLS = {"outline", "labels"}  # rows that need `OUTLINE_MIN` samples
CENTRES = ("x", "y", "cx", "cy")
TEXT = {"VARCHAR", "JSON", "BLOB"}  # a BLOB is read unpacked (`AppDao.rows`)


def _columns(
    table: str, types: dict[str, str], found: list[Row], known: Known, skip: str | None
) -> Iterator[Finding]:
    for c, kind in types.items():
        if c != skip and kind in TEXT:
            values = {r[c] for r in found if r[c] is not None}
            rules = {rule for v in values if (rule := text_verdict(v, known))}
            yield from (Finding(table, c, rule) for rule in sorted(rules))


def _centres(table: str, columns: dict[str, str], found: list[Row]) -> Iterator[Finding]:
    if table in CELLS and (n := sum(1 for r in found if r["n"] < OUTLINE_MIN)):
        yield Finding(table, f"n in {n} rows", "thin_cell")
    for c in CENTRES:
        if c in columns and not all(centred(r[c]) for r in found):
            yield Finding(table, c, "fine_grid")


# share (k, n) scans the answers of one share of the teams: the n shares together find what one
# scan finds
def scan(app: Engine, known: Known = NOTHING, share: tuple[int, int] = (0, 1)) -> list[Finding]:
    dao = AppDao(app)
    out = [
        Finding(table, c, "forbidden_column")
        for table, columns in dao.types().items()
        for c in columns
        if c in FORBIDDEN_COLUMNS and share[0] == 0
    ]
    for table, types, found in dao.rows(share):
        body = JSON_TABLES.get(table)
        out += _columns(table, types, found, known, body)
        if table == "answers":
            out += scan_answers(found, known)
        elif body:
            first = next(iter(types))
            for r in found:
                out += payload(table, str(r[first]), json.loads(r[body]), known)
        else:
            out += _centres(table, types, found)
    return out
