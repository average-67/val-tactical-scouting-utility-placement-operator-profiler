# Any leak finding fails the export. Findings name the table and place, never the value,
# because the CLI logs them (docs/decisions.md, section 2).

import re
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence
from val_scout.core.floor import FORBIDDEN_COLUMNS, GRID, GRID_CM
from val_scout.core.minimaps import MINIMAPS, frame_image
from val_scout.dao.build_store import grid_ids
from val_scout.export import kept_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection, Engine


# payload keys that name one round or moment of the event data, beyond the forbidden columns; a key
# with no value (null, empty) carries nothing
FORBIDDEN_KEYS = FORBIDDEN_COLUMNS | {"round", "t", "evidence", "file", "session"}
# `/counters` serves `Suggestion.evidence` (composed at request time): allowed in served responses
SERVED_KEYS = frozenset({"evidence"})
EVIDENCE = tuple(Evidence)  # a plain `evidence` marker is allowed, an evidence list is not
FRAMES = frozenset(frame_image(m) for m in MINIMAPS)  # the minimap ids are public catalog ids
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
NUMBER = re.compile(r"^\d{3,}$")
SEASON = re.compile(r"^20\d\d$")

UUID_LENGTH = 36
CONTAINERS = (dict, list)  # a constant tuple: `dict | list` is rebuilt at every call


@dataclass(frozen=True)
class Finding:
    table: str
    where: str
    rule: str


@dataclass(frozen=True)
class Known:
    ids: set[str]  # every GRID ID in the build tables
    handles: frozenset[str]  # public player handles; some are all digits ("113")

    # `conn`: the export's open build connection, whose kept reads are already cached in this
    # process; `run_cache.clear` at the end of the run empties them, as the claim check reuses them
    @classmethod
    def of(cls, build: Engine, conn: Connection | None = None) -> Known:
        if conn is None:
            with build.connect() as fresh:
                return cls.of(build, fresh)
        handles = frozenset(r.player for r in kept_rows.team_rosters(conn))
        return cls(grid_ids(build), handles)


NOTHING = Known(ids=set(), handles=frozenset())


def text_verdict(value: str, known: Known) -> str | None:
    if value in FRAMES:
        return None
    if value in known.ids:
        return "grid_id"
    # the cheap tests first: the regexes run only on a string that can match them (a UUID has 36
    # characters with hyphens; a number starts with a digit)
    if len(value) >= UUID_LENGTH and "-" in value and UUID.search(value):
        return "grid_id"
    if (
        value[:1].isdecimal()
        and NUMBER.match(value)
        and not SEASON.match(value)
        and value not in known.handles
    ):
        return "grid_id"
    return None


def centred(v: object) -> bool:
    return isinstance(v, int | float) and v % GRID_CM == GRID_CM // 2


# Report an ID or date key at its parent so a finding never carries it. One list is filled in
# document order; scalars are checked in the loop that meets them, with no call of their own.
def payload(table: str, at: str, value: object, known: Known = NOTHING) -> list[Finding]:
    out: list[Finding] = []
    _walk(out, table, at, value, known)
    return out


def _walk(out: list[Finding], table: str, at: str, value: object, known: Known) -> None:
    if isinstance(value, dict):
        _walk_dict(out, table, at, value, known)
    elif isinstance(value, list):
        _walk_list(out, table, at, value, known)
    elif isinstance(value, str) and (rule := text_verdict(value, known)):
        out.append(Finding(table, at, rule))


def _walk_dict(out: list[Finding], table: str, at: str, value: dict, known: Known) -> None:
    out += [Finding(table, at, rule) for rule in _groups(value)]
    for key, v in value.items():
        name = str(key)
        if (
            name in FORBIDDEN_KEYS
            and not (table == "served" and name in SERVED_KEYS)
            and not _marker(name, v)
            and v not in (None, [], {}, "")
        ):
            out.append(Finding(table, at, "forbidden_column"))
        rule = text_verdict(name, known)
        if rule:
            out.append(Finding(table, at, rule))
        where = at if rule else f"{at}.{key}"
        if isinstance(v, CONTAINERS):
            _walk(out, table, where, v, known)
        elif isinstance(v, str) and (found := text_verdict(v, known)):
            out.append(Finding(table, where, found))


def _marker(name: str, v: object) -> bool:
    return name == "evidence" and isinstance(v, str) and v in EVIDENCE


def _walk_list(out: list[Finding], table: str, at: str, value: list, known: Known) -> None:
    for i, v in enumerate(value):
        if isinstance(v, CONTAINERS):
            _walk(out, table, f"{at}[{i}]", v, known)
        elif isinstance(v, str) and (found := text_verdict(v, known)):
            out.append(Finding(table, f"{at}[{i}]", found))


def _groups(v: dict) -> list[str]:
    return ["fine_grid"] if isinstance(v.get("grid"), int) and v["grid"] > GRID else []
