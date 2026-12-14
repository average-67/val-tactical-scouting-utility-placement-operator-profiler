# Any leak finding fails the export. Findings name the table and place, never the value,
# because the CLI logs them (docs/decisions.md, section 2).

import re
from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence
from val_scout.core.floor import (
    FORBIDDEN_COLUMNS,
    GRID,
    GRID_CM,
    is_rate,
    keep_cell,
    one_game,
)
from val_scout.core.minimaps import MINIMAPS, frame_image
from val_scout.dao.build_store import grid_ids
from val_scout.export import kept_rows
from val_scout.export.privacy.kept import KeptUnits

if TYPE_CHECKING:
    from sqlalchemy import Connection, Engine


# payload keys that name one game, round or moment, beyond the forbidden columns; a key with no
# value (null, empty) carries nothing
FORBIDDEN_KEYS = FORBIDDEN_COLUMNS | {"round", "t", "evidence", "file", "session"}
EVIDENCE = tuple(Evidence)  # a plain `evidence` marker is allowed, an evidence list is not
FRAMES = frozenset(frame_image(m) for m in MINIMAPS)  # the minimap ids are public catalog ids
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
NUMBER = re.compile(r"^\d{3,}$")
SEASON = re.compile(r"^20\d\d$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}")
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
    kept: KeptUnits | None = None  # None: the unit and sum rules are skipped

    # `conn`: the export's open build connection, whose kept reads are already cached; they stay
    # cached until the run ends (`run_cache.clear`), as the claim check reuses them
    @classmethod
    def of(cls, build: Engine, conn: Connection | None = None) -> Known:
        if conn is None:
            with build.connect() as fresh:
                return cls.of(build, fresh)
        handles = frozenset(r.player for r in kept_rows.team_rosters(conn))
        return cls(grid_ids(build), handles, KeptUnits.of(conn))


NOTHING = Known(ids=set(), handles=frozenset())


def text_verdict(value: str, known: Known) -> str | None:
    if value in FRAMES:
        return None
    if value in known.ids:
        return "grid_id"
    # the cheap tests first: the regexes run only on a string that can match them (a UUID has 36
    # characters with hyphens; a number or a date starts with a digit)
    if len(value) >= UUID_LENGTH and "-" in value and UUID.search(value):
        return "grid_id"
    if value[:1].isdecimal():
        if NUMBER.match(value) and not SEASON.match(value) and value not in known.handles:
            return "grid_id"
        if DATE.match(value):
            return "date"
    return None


def is_thin(n: object) -> bool:
    return isinstance(n, int) and one_game(n)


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
        if name in FORBIDDEN_KEYS and v not in (None, [], {}, "") and not _marker(name, v):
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
    out = []
    if is_rate(v) and is_thin(v["n"]):
        out.append("one_game_group")
    if v.get("hidden") is True and (v.get("x") or v.get("n")):
        out.append("hidden_with_counts")
    shown = [v.get(k) for k in ("rate", "league")]
    if v.get("shrunk") is not None and any(isinstance(r, dict) and r.get("hidden") for r in shown):
        out.append("hidden_with_counts")  # a habit's shrunk rate over a hidden count
    if is_thin(v.get("played")):
        out.append("one_game_group")
    if {"rows", "grid", "columns"} <= v.keys() and any(not keep_cell(r[-1]) for r in v["rows"]):
        out.append("thin_cell")
    if isinstance(v.get("grid"), int) and v["grid"] > GRID:
        out.append("fine_grid")
    return out
