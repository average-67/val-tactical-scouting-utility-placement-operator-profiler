# Any leak finding fails the export. Findings name the table and place, never the value,
# because the CLI logs them (docs/decisions.md, section 2).


import json
import re
from collections import Counter
from dataclasses import dataclass, field
from functools import partial
from typing import TYPE_CHECKING

from val_scout.core.floor import (
    FORBIDDEN_COLUMNS,
    GRID,
    GRID_CM,
    MIN_CELL,
    MIN_GAMES,
    keep_cell,
    one_game,
)
from val_scout.core.minimaps import MINIMAPS, frame_image
from val_scout.core.windows import ALL, OPP, opponent_key
from val_scout.dao.app import AppDao
from val_scout.dao.app_schema import ANSWER_KEY
from val_scout.dao.build_store import grid_ids
from val_scout.export import keep
from val_scout.export.answers import map_relations, one_map_left
from val_scout.export.remainder import (
    SLICED,
    WINDOWED,
    Relation,
    across_maps,
    across_slices,
    across_windows,
    inside,
    nested,
    one_game_left,
    window_tree,
)
from val_scout.schemas.enums import OPERATOR_FEATURES, OPPONENT_FEATURES, Feature

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator

    from sqlalchemy import Connection, Engine

    from val_scout.dao.app import Row

# payload keys that name one game, round or moment, beyond the forbidden columns; a key with no
# value (null, empty) carries nothing
FORBIDDEN_KEYS = FORBIDDEN_COLUMNS | {"round", "t", "evidence", "file", "session"}
FRAMES = frozenset(frame_image(m) for m in MINIMAPS)  # the minimap ids are public catalog ids
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
NUMBER = re.compile(r"^\d{3,}$")
SEASON = re.compile(r"^20\d\d$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}")
VETO_KEYS = {"maps", "after", "usual", "thin"}  # shares only, never one order
JSON_TABLES = {"answers": "payload", "manifest": "value"}
CELLS = {"outline", "labels"}  # rows that need `MIN_CELL` samples
CENTRES = ("x", "y", "cx", "cy")
TEMPORAL = ("DATE", "TIME", "INTERVAL")  # DuckDB types of a date or time
TEXT = {"VARCHAR", "JSON", "BLOB"}  # a BLOB is read unpacked (`AppDao.rows`)


@dataclass(frozen=True)
class Finding:
    table: str
    where: str
    rule: str


@dataclass(frozen=True)
class Kept:
    windows: set[str]
    games: dict[tuple[str, str, str], int]  # kept maps per (team, map, window)
    player_maps: dict[tuple[str, str, str, str], int]  # (team, map or "", window, player)
    catalog_teams: dict[str, tuple[int, int, int, int, bool]] = field(default_factory=dict)
    window_kinds: dict[tuple[str, str], str] = field(default_factory=dict)
    season_events: dict[tuple[str, str], set[str]] = field(default_factory=dict)
    members: dict[tuple[str, str], frozenset[str]] = field(default_factory=dict)  # games per window

    @classmethod
    def of(cls, conn: Connection) -> Kept:
        found = [*keep.windows(conn), *keep.opponent_windows(conn)]
        games = Counter((k.team, k.map, k.window) for k in found)
        played: dict[tuple[str, str, str, str], set[str]] = {}
        for team, game, m, w, player in keep.kept_players(conn):
            for mm in (m, ""):
                played.setdefault((team, mm, w, player), set()).add(game)
        player_maps = {key: len(g) for key, g in played.items()}
        team_games: dict[str, list[keep.KeptGame]] = {}
        for game in keep.team_games(conn):
            team_games.setdefault(game.team, []).append(game)
        team_series: dict[str, list[bool | None]] = {}
        for team, _, _, won, _ in keep.team_series(conn):
            team_series.setdefault(team, []).append(won)
        catalog_teams = {}
        for team, team_found in team_games.items():
            series = team_series.get(team, [])
            hidden = one_game(len(series))
            catalog_teams[team] = (
                len(team_found),
                sum(1 for game in team_found if game.won),
                0 if hidden else len(series),
                0 if hidden else sum(1 for won in series if won),
                hidden,
            )
        window_kinds: dict[tuple[str, str], str] = {}
        season_games: dict[tuple[str, str], set[str]] = {}
        event_games: dict[tuple[str, str], set[str]] = {}
        games_of: dict[tuple[str, str], set[str]] = {}
        for team, game, _, window, kind in keep.window_membership(conn):
            window_kinds[team, window] = kind
            games_of.setdefault((team, window), set()).add(game)
            if kind == "season":
                season_games.setdefault((team, window), set()).add(game)
            elif kind == "event":
                event_games.setdefault((team, window), set()).add(game)
        season_events = {
            season: {
                event[1]
                for event, event_games_found in event_games.items()
                if event[0] == season[0] and event_games_found & season_games_found
            }
            for season, season_games_found in season_games.items()
        }
        return cls(
            {k.window for k in found},
            dict(games),
            player_maps,
            catalog_teams,
            window_kinds,
            season_events,
            {key: frozenset(found) for key, found in games_of.items()},
        )


@dataclass(frozen=True)
class Known:
    ids: set[str]  # every GRID ID in the build tables
    handles: frozenset[str]  # public player handles; some are all digits ("113")
    kept: Kept | None = None  # None: the unit and sum rules are skipped

    # `conn`: the export's open build connection, whose kept reads are already cached; they stay
    # cached until the run ends (`reads.clear`), as the claim check reuses them
    @classmethod
    def of(cls, build: Engine, conn: Connection | None = None) -> Known:
        if conn is None:
            with build.connect() as fresh:
                return cls.of(build, fresh)
        handles = frozenset(r.player for r in keep.team_rosters(conn))
        return cls(grid_ids(build), handles, Kept.of(conn))


NOTHING = Known(ids=set(), handles=frozenset())


def _text(value: str, known: Known) -> str | None:
    if value in FRAMES:
        return None
    if value in known.ids or UUID.search(value):
        return "grid_id"
    if NUMBER.match(value) and not SEASON.match(value) and value not in known.handles:
        return "grid_id"
    if DATE.match(value):
        return "date"
    return None


def _thin(n: object) -> bool:
    return isinstance(n, int) and one_game(n)


def _centred(v: object) -> bool:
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
            if rule := _text(name, known):
                out.append(Finding(table, at, rule))
            out += payload(table, at if rule else f"{at}.{key}", v, known)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            out += payload(table, f"{at}[{i}]", v, known)
    elif isinstance(value, str) and (rule := _text(value, known)):
        out.append(Finding(table, at, rule))
    return out


def _groups(v: dict) -> list[str]:
    out = []
    if {"x", "n", "unit"} <= v.keys() and _thin(v["n"]):
        out.append("one_game_group")
    if v.get("hidden") is True and (v.get("x") or v.get("n")):
        out.append("hidden_with_counts")
    if _thin(v.get("games")):
        out.append("one_game_group")
    if {"rows", "grid", "columns"} <= v.keys() and any(not keep_cell(r[-1]) for r in v["rows"]):
        out.append("thin_cell")
    if isinstance(v.get("grid"), int) and v["grid"] > GRID:
        out.append("fine_grid")
    return out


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
            rules = {rule for v in values if (rule := _text(v, known))}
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
        if c in columns and not all(_centred(r[c]) for r in found):
            yield Finding(table, c, "fine_grid")


def _catalog_windows(found: list[Row], kept: Kept) -> Iterator[Finding]:
    expected: Counter[tuple[str, str]] = Counter()
    for (team, _, window), games in kept.games.items():
        if OPP not in window:
            expected[team, window] += games
    actual = {(r["team"], r["window"]): r["games"] for r in found}
    if dict(expected) != actual:
        yield Finding("catalog_windows", "games", "catalog_counts")


def _catalog_teams(found: list[Row], kept: Kept) -> Iterator[Finding]:
    expected = {team: counts[:4] for team, counts in kept.catalog_teams.items()}
    actual = {r["team"]: (r["maps"], r["wins"], r["series"], r["series_won"]) for r in found}
    if expected != actual:
        yield Finding("catalog_teams", "counts", "catalog_counts")
    hidden = {team: counts[4] for team, counts in kept.catalog_teams.items()}
    if hidden != {r["team"]: r["series_hidden"] for r in found}:
        yield Finding("catalog_teams", "series_hidden", "catalog_hidden")


class Units:
    def __init__(self, kept: Kept) -> None:
        self.kept = kept

    # A (team, map, window) must come from kept games only: a unit of fewer maps is never shown.
    def unit(self, team: str, m: str, window: str) -> str | None:
        if window not in self.kept.windows:
            return "unknown_window"
        if m and (team, m, window) not in self.kept.games:
            return "unkept_unit"
        return None

    # Every level is summed from the kept units: its maps must be exactly theirs.
    def total(self, team: str, m: str, window: str, maps: object) -> bool:
        kept_maps = sum(
            n
            for (t, mm, w), n in self.kept.games.items()
            if t == team and w == window and (not m or mm == m)
        )
        return maps == kept_maps

    # A player line adds up from the player's kept maps only: `MIN_GAMES` or more of them.
    def roster(self, team: str, window: str, players: list[dict], m: str = "") -> bool:
        return all(
            p["maps"].get("hidden")
            or MIN_GAMES
            <= p["maps"]["x"]
            <= self.kept.player_maps.get((team, m, window, p["name"]), 0)
            for p in players
        )

    # A named handle (Operator holder, spot players) has `MIN_GAMES` kept maps in the window.
    def named(self, team: str, window: str, handles: list[str | None], m: str = "") -> bool:
        return all(
            h is None or self.kept.player_maps.get((team, m, window, h), 0) >= MIN_GAMES
            for h in handles
        )


# the relations of a stored answer; an answer of another shape has none (its shape is the
# schema's to check)
def _relations(make: Callable[[], list[Relation]]) -> list[Relation]:
    try:
        return make()
    except KeyError, TypeError, IndexError:
        return []


def _remainders(table: str, at: str, relations: list[Relation]) -> Iterator[Finding]:
    for relation in relations:
        if one_game_left(relation):
            yield Finding(table, f"{at}/{relation.name}", "one_game_remainder")


def window_remainders(found: list[Row], kept: Kept | None = None) -> Iterator[Finding]:
    if kept is None:
        for row in found:
            if one_game(row["games"]):
                yield Finding("catalog_windows", "windows", "one_game_group")
        return
    by_team: dict[str, dict[str, int]] = {}
    for r in found:
        by_team.setdefault(r["team"], {})[r["window"]] = r["games"]
    for team, games in by_team.items():
        seasons = [
            window
            for (mapped_team, window), kind in kept.window_kinds.items()
            if mapped_team == team and kind == "season"
        ]
        relations = [Relation("all", games.get(ALL, 0), [{"n": games.get(s, 0)} for s in seasons])]
        relations.extend(
            Relation(
                season,
                games.get(season, 0),
                [
                    {"n": games.get(event, 0)}
                    for event in kept.season_events.get((team, season), set())
                ],
            )
            for season in seasons
        )
        relations.extend(
            Relation(f"{parent}/{kid}", games.get(parent, 0), [{"n": games.get(kid, 0)}])
            for parent, kid in nested(team, kept.window_kinds, kept.members)
        )
        yield from _remainders("catalog_windows", "windows", relations)


def _answers(found: list[Row], known: Known) -> Iterator[Finding]:
    units = Units(known.kept) if known.kept else None
    filters: dict[str, dict[str, object]] = {}
    by_map: dict[tuple[str, str, str], dict[str, dict]] = {}  # the habits and sliced answers
    windowed: dict[tuple[str, str, str], dict[str, dict]] = {}
    for r in ({**r, "payload": json.loads(r["payload"])} for r in found):
        # the row's key names the place unless the key itself leaks
        leaks = any(_text(r[k], known) for k in ANSWER_KEY if r[k])
        at = "answers" if leaks else "/".join(r[k] for k in ANSWER_KEY)
        yield from payload("answers", at, r["payload"], known)
        if r["feature"] == Feature.filters:
            yield from _filters_row(r, at, known, filters)
            continue
        if r["feature"] == Feature.reference:  # league-wide, no team or window
            continue
        yield from _remainders(
            "answers", at, _relations(partial(inside, r["feature"], r["payload"]))
        )
        # an opponent's slice is read in its own window
        w = r["window"]
        if r["feature"] in OPPONENT_FEATURES and r["opponent"]:
            w = opponent_key(w, r["opponent"])
        windowed.setdefault((r["team"], r["feature"], r["map"]), {})[w] = r["payload"]
        if r["feature"] == Feature.habits or r["feature"] in SLICED:
            by_map.setdefault((r["team"], w, r["feature"]), {})[r["map"]] = r["payload"]
        if units and (rule := units.unit(r["team"], r["map"], w)):
            yield Finding("answers", at, rule)
        yield from (Finding("answers", at, rule) for rule in _answer({**r, "window": w}, units))
    for by_map_filters in filters.values():
        if not _filter_sums(by_map_filters):
            yield Finding("answers", "filters", "difference")
    yield from _across_windows(windowed, known)
    yield from _across_maps(by_map)


# a menu row is summed later; an opponents row holds no menu, only its map counts
def _filters_row(
    r: dict, at: str, known: Known, filters: dict[str, dict[str, object]]
) -> Iterator[Finding]:
    if "values" in r["payload"]:
        filters.setdefault(r["team"], {})[r["map"]] = r["payload"]
    elif known.kept and _opponent_maps_left(r, known.kept):
        yield Finding("answers", at, "one_game_remainder")


# the opponents' maps in a window must not leave one map of it, nor of each opponent's maps
def _opponent_maps_left(r: dict, kept: Kept) -> bool:
    def total(m: str) -> int:
        return sum(
            n
            for (t, mm, w), n in kept.games.items()
            if (t, w) == (r["team"], r["window"]) and (not m or mm == m)
        )

    entries = r["payload"].get("opponents", [])
    return any(one_map_left(rel) for rel in map_relations(entries, total))


# the all-maps answer against the answers on each map
def _across_maps(found: dict[tuple[str, str, str], dict[str, dict]]) -> Iterator[Finding]:
    for (team, window, feature), by_map in found.items():
        if "" not in by_map:
            continue
        if feature == Feature.habits:
            parts = [b for m, b in sorted(by_map.items()) if m]
            relations = _relations(partial(across_maps, by_map[""], parts))
            yield from _remainders("answers", "habits", relations)
        else:
            relations = _relations(partial(across_slices, feature, by_map))
            yield from _remainders("answers", f"{team}/{window}/{feature}", relations)


# a cell in a window and in the windows under it differs by 0 or 2+
def _across_windows(
    windowed: dict[tuple[str, str, str], dict[str, dict]], known: Known
) -> Iterator[Finding]:
    if known.kept is None:
        return
    trees: dict[str, list[tuple[str, list[str]]]] = {}
    for (team, feature, _), bodies in windowed.items():
        if feature in WINDOWED:
            if (tree := trees.get(team)) is None:
                kept = known.kept
                tree = trees[team] = window_tree(
                    team, kept.window_kinds, kept.season_events, kept.members
                )
            yield from _remainders(
                "answers", f"{team}/{feature}", across_windows(feature, tree, bodies)
            )


def _answer(r: dict, units: Units | None) -> Iterator[str]:
    feature, team, window, m, body = r["feature"], r["team"], r["window"], r["map"], r["payload"]
    if feature == "spots" and any(p["maps"]["x"] < MIN_GAMES for p in body["spots"]):
        yield "one_game_group"
    if feature in {"matchup", "counters"}:
        found = body["counters"]
        if any(c["hit"]["n"] < MIN_CELL for c in found):
            yield "thin_counter"
        if any(n["count"]["x"] < MIN_CELL for c in found for n in c["near"]):
            yield "thin_near"
    if feature == "veto" and (
        set(body) - VETO_KEYS
        or any(
            s["rate"]["x"] < MIN_GAMES and not s["rate"].get("hidden")
            for s in body.get("usual", [])
        )
    ):
        yield "veto_sequence"
    elif feature == "overview" and units and not units.total(team, m, window, body["maps_played"]):
        yield "unit_maps"
    elif feature == "players" and units and not units.roster(team, window, body["players"], m):
        yield "one_game_player"
    # an Operator holder is named on a map slice by the maps played there
    if units and not units.named(
        team, window, _handles(feature, body), m if feature in OPERATOR_FEATURES else ""
    ):
        yield "one_game_player"


def _handles(feature: str, body: dict) -> list[str | None]:
    if feature in OPERATOR_FEATURES:
        return [body["main_holder"]]
    if feature == "spots":
        return [h for s in body["spots"] for h in s["players"]] + [
            a["top_player"] for a in body["abilities"]
        ]
    return []


# The all-maps filter values are the sum of the per-map ones: a difference would show one game.
def _filter_sums(by_map: dict[str, object]) -> bool:
    def counts(body: object) -> Counter[tuple[str, str]]:
        row_values = body["values"] if isinstance(body, dict) else []
        found = body["windows"] if isinstance(body, dict) else []
        return Counter({(r["kind"], r["value"]): r["games"] for r in row_values}) + Counter(
            {("window", w["value"]): w["games"] for w in found}
        )

    per_map = sum((counts(b) for m, b in by_map.items() if m), Counter())
    return "" not in by_map or counts(by_map[""]) == per_map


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
            out += _answers(found, known)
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
