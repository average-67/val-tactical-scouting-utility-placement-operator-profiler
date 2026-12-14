# Any leak finding fails the export. Findings name the table and place, never the value,
# because the CLI logs them (docs/decisions.md, section 2).

import re
from dataclasses import dataclass
from typing import TYPE_CHECKING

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
FRAMES = frozenset(frame_image(m) for m in MINIMAPS)  # the minimap ids are public catalog ids
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
NUMBER = re.compile(r"^\d{3,}$")
SEASON = re.compile(r"^20\d\d$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}")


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
    if value in known.ids or UUID.search(value):
        return "grid_id"
    if NUMBER.match(value) and not SEASON.match(value) and value not in known.handles:
        return "grid_id"
    if DATE.match(value):
        return "date"
    return None


def is_thin(n: object) -> bool:
    return isinstance(n, int) and one_game(n)


def centred(v: object) -> bool:
    return isinstance(v, int | float) and v % GRID_CM == GRID_CM // 2


# Report an ID or date key at its parent so a finding never carries it.
def payload(table: str, at: str, value: object, known: Known = NOTHING) -> list[Finding]:
    out = []
    if isinstance(value, dict):
        out += [Finding(table, at, rule) for rule in _groups(value)]
        for key, v in value.items():
            name = str(key)
            if name in FORBIDDEN_KEYS and v not in (None, [], {}, ""):
                out.append(Finding(table, at, "forbidden_column"))
            if rule := text_verdict(name, known):
                out.append(Finding(table, at, rule))
            out += payload(table, at if rule else f"{at}.{key}", v, known)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            out += payload(table, f"{at}[{i}]", v, known)
    elif isinstance(value, str) and (rule := text_verdict(value, known)):
        out.append(Finding(table, at, rule))
    return out


def _groups(v: dict) -> list[str]:
    out = []
    if is_rate(v) and is_thin(v["n"]):
        out.append("one_game_group")
    if v.get("hidden") is True and (v.get("x") or v.get("n")):
        out.append("hidden_with_counts")
    if is_thin(v.get("games")):
        out.append("one_game_group")
    if {"rows", "grid", "columns"} <= v.keys() and any(not keep_cell(r[-1]) for r in v["rows"]):
        out.append("thin_cell")
    if isinstance(v.get("grid"), int) and v["grid"] > GRID:
        out.append("fine_grid")
    return out
