# Build the build database (`.cache/build.duckdb`) from the GRID data repo: catalog from `meta/`,
# then every feed, then the derived tables. Plain rows (dicts), no dataframe library.
#
# The tables hold licensed data and live in `.cache/` (git-ignored); never commit or upload them.

import csv
import os
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from typing import TYPE_CHECKING, Any

from val_scout.core.rules import ECO_LOADOUT, HALF_LOADOUT
from val_scout.dao import build_store
from val_scout.dao.build_schema import metadata
from val_scout.ingest.game import SeriesRows, read_series
from val_scout.ingest.report import IngestReport

if TYPE_CHECKING:
    from collections import Counter
    from collections.abc import Callable, Iterable, Iterator
    from pathlib import Path

type Row = dict[str, Any]
type Tables = dict[str, list[Row]]

TABLES = [name for name in SeriesRows.__dataclass_fields__ if name != "stats"]

# Sort order of the stored tables: nearly every query filters on `team_id`, then a game, then
# a round (benchmark in the research archive outside the repo, val/benchmarks/).
SORT = {
    "games": ["started_at", "game_id"],
    "rosters": ["game_id", "team_id", "player_id"],
    "players": ["player_id"],
    "rounds": ["team_id", "game_id", "round"],
    "loadouts": ["team_id", "game_id", "round", "player_id"],
    "kills": ["killer_team", "game_id", "round", "t", "killer_id", "victim_id"],
    "plants": ["team_id", "game_id", "round", "t", "player_id"],
    "sniper_positions": ["team_id", "game_id", "round", "t", "player_id"],
    "abilities": ["team_id", "game_id", "round", "t", "player_id", "ability"],
    "vetoes": ["series_id", "seq"],
}


# how a stored value is read back into its column's type (what a typed dataframe cast did)
CAST: dict[str, Callable[[Any], Any]] = {
    "String": str,
    "Integer": int,
    "BigInteger": int,
    "Double": float,
    "Boolean": bool,
    "DateTime": lambda v: v,  # parsed when the catalog is read
}


# stable sort, nulls last (a missing value sorts after every other)
def ordered(rows: list[Row], by: list[str]) -> list[Row]:
    return sorted(rows, key=lambda r: tuple((r[c] is None, r[c]) for c in by))


def game_team(t: Tables) -> list[Row]:
    common = ["game_id", "series_id", "game_number", "map", "patch", "started_at", "event", "stage"]
    sides = []
    for a, b in ((1, 2), (2, 1)):
        for g in t["games"]:
            win, me = g["winner_team_id"], g[f"team{a}_id"]
            sides.append(
                {
                    **{c: g[c] for c in common},
                    "team_id": me,
                    "team_name": g[f"team{a}_name"],
                    "opp_id": g[f"team{b}_id"],
                    "opp_name": g[f"team{b}_name"],
                    "score": g[f"team{a}_score"],
                    "opp_score": g[f"team{b}_score"],
                    "won": None if win is None or me is None else win == me,
                }
            )
    return ordered(sides, ["team_id", "started_at", "game_id"])


# Mark the pistol rounds of each team's game: round 1 and the first round after the first side
# change (13 in a normal game, not always: the side is read, not assumed). Returns the set of
# (game_id, team_id, round) that are pistols.
def pistols(rounds: Iterable[Row]) -> set[tuple[Any, Any, Any]]:
    by_game: dict[tuple, list[Row]] = defaultdict(list)
    for r in rounds:
        by_game[r["game_id"], r["team_id"]].append(r)
    marked = set()
    for (game, team), unsorted in by_game.items():
        found = sorted(unsorted, key=lambda r: (r["round"] is None, r["round"]))
        first = next((r["side"] for r in found if r["side"] is not None), None)
        swap = min(
            (r["round"] for r in found if first is not None and r["side"] not in (None, first)),
            default=None,
        )
        marked |= {
            (game, team, r["round"])
            for r in found
            if r["round"] is not None and r["round"] in (1, swap)
        }
    return marked


# Buy types follow the team's loadout value at the end of the buy phase: pistol rounds (see
# `pistols`), eco under 10,000 credits, half buy under 20,000, else full buy (also without a
# loadout).
def team_round(t: Tables) -> list[Row]:
    loadout: dict[tuple, list[Row]] = defaultdict(list)
    for r in t["loadouts"]:
        loadout[r["game_id"], r["round"], r["team_id"]].append(r)
    game = {(g["game_id"], g["team_id"]): g for g in t["game_team"]}
    pistol = pistols(t["rounds"])
    out = []
    for r in t["rounds"]:
        g = game.get((r["game_id"], r["team_id"]))
        if not r["decided"] or g is None or None in (r["game_id"], r["team_id"]):
            continue
        key = (r["game_id"], r["round"], r["team_id"])
        mine = loadout.get(key, []) if r["round"] is not None else []
        values = [m["loadout"] for m in mine if m["loadout"] is not None]
        total = sum(values) if values else None
        if (r["game_id"], r["team_id"], r["round"]) in pistol:
            buy = "pistol"
        elif total is not None and total < ECO_LOADOUT:
            buy = "eco"
        elif total is not None and total < HALF_LOADOUT:
            buy = "half"
        else:
            buy = "full"
        out.append(
            {
                **r,
                "map": g["map"],
                "patch": g["patch"],
                "opp_id": g["opp_id"],
                "loadout": total,
                "operators": sum(m["sniper"] == "operator" for m in mine),
                "buy": buy,
            }
        )
    return ordered(out, ["team_id", "game_id", "round"])


def series_team(t: Tables) -> list[Row]:
    groups: dict[tuple, list[Row]] = defaultdict(list)
    for g in ordered(t["game_team"], ["started_at", "game_id"]):
        groups[g["series_id"], g["team_id"]].append(g)
    out = []
    for (series, team), found in groups.items():
        won = sum(g["won"] is True for g in found)
        lost = sum(g["won"] is False for g in found)
        started = [g["started_at"] for g in found if g["started_at"] is not None]
        first = found[0]
        out.append(
            {
                "series_id": series,
                "team_id": team,
                **{c: first[c] for c in ("team_name", "opp_id", "opp_name", "event", "stage")},
                "started_at": min(started, default=None),
                "maps_won": won,
                "maps_lost": lost,
                "won": won > lost,
            }
        )
    return ordered(out, ["team_id", "started_at", "series_id"])


def comps(t: Tables) -> list[Row]:
    names: dict[tuple, list[str]] = defaultdict(list)
    for r in t["rosters"]:
        found = names[r["game_id"], r["team_id"]]  # a team with no character still has a row
        if r["character_name"] is not None:
            found.append(r["character_name"])
    out = [
        {"game_id": game, "team_id": team, "comp": " ".join(sorted(found))}
        for (game, team), found in names.items()
    ]
    return ordered(out, ["team_id", "game_id"])


def casts(t: Tables) -> list[Row]:
    agents: dict[tuple, list[Any]] = defaultdict(list)
    for lo in t["loadouts"]:
        agents[lo["game_id"], lo["round"], lo["player_id"]].append(lo["agent"])
    out = []
    for a in t["abilities"]:
        key = (a["game_id"], a["round"], a["player_id"])
        # a missing key part never joins, as in SQL
        found = [] if None in key else agents.get(key, [])
        out += [{**a, "agent": x} for x in found or [None]]
    return ordered(out, ["team_id", "game_id", "round", "t", "player_id", "ability"])


# Derived tables the API reads, stored so a request does not re-aggregate 400k loadouts (the
# benchmark measured 37% less time). Order matters: later tables read earlier ones.
DERIVED: dict[str, Callable[[Tables], list[Row]]] = {
    "game_team": game_team,
    "team_round": team_round,
    "series_team": series_team,
    "comps": comps,
    "casts": casts,
}


# the rows of a catalog CSV for the `val` title; an empty field is a missing value
def read_csv(path: Path) -> list[Row]:
    with path.open(newline="", encoding="utf-8") as f:
        rows = [{k: v or None for k, v in r.items()} for r in csv.DictReader(f)]
    return [{k: v for k, v in r.items() if k != "title"} for r in rows if r["title"] == "val"]


def catalog(data: Path) -> Tables:
    with (data / "val" / "series.csv").open(newline="", encoding="utf-8") as f:
        series = {r["series_id"]: r for r in csv.DictReader(f)}
    games = []
    for g in read_csv(data / "meta" / "games.csv"):
        s = series.get(g["series_id"])
        if g["session_valid"] != "True" or s is None:
            continue
        games.append(
            {
                **g,
                **{c: s[c] or None for c in ("event", "stage", "file", "ability_supplement")},
                "game_number": int(g["game_number"]),
                "team1_score": int(g["team1_score"]),
                "team2_score": int(g["team2_score"]),
                "started_at": datetime.fromisoformat(g["started_at"]),
            }
        )
    valid = {g["game_id"] for g in games}
    rosters = [r for r in read_csv(data / "meta" / "rosters.csv") if r["game_id"] in valid]
    return {"games": games, "rosters": rosters, "players": read_csv(data / "meta" / "players.csv")}


def _one(job: tuple[str, Path, Path | None, set[str]]) -> tuple[Tables, Counter]:
    part = read_series(*job)
    return {t: getattr(part, t) for t in TABLES}, part.stats


# a table's rows in its build table's column order, each value in its column's type; a column the
# rows lack (a catalog CSV of test data) is null, and every row comes from the grid feed
def table_rows(name: str, rows: list[Row]) -> Iterator[tuple]:
    columns = [c for c in metadata.tables[name].columns if c.name != "source"]
    names = {c.name for c in columns}
    if extra := {k for r in rows for k in r} - names:
        msg = f"{name}: columns missing from the schema: {extra}"
        raise ValueError(msg)
    kinds = [(c.name, CAST[type(c.type).__name__]) for c in columns]
    for r in rows:
        values = [r.get(name) for name, _ in kinds]
        yield (
            *(v if v is None else kind(v) for v, (_, kind) in zip(values, kinds, strict=True)),
            "grid",
        )


def ingest(data: Path, db: Path, workers: int | None = None) -> IngestReport:
    meta = catalog(data)
    games = meta["games"]
    report = IngestReport()
    report.add_catalog(read_csv(data / "meta" / "games.csv"), games)
    valid = {g["game_id"] for g in games}
    jobs = {}
    for row in games:
        supplement = data / row["ability_supplement"] if row["ability_supplement"] else None
        jobs.setdefault(row["series_id"], (row["series_id"], data / row["file"], supplement, valid))
    parts: Tables = {t: [] for t in TABLES}
    with ProcessPoolExecutor(workers or max(1, (os.cpu_count() or 2) - 2)) as pool:
        for part, stats in pool.map(_one, list(jobs.values()), chunksize=2):
            report.add_series(stats)
            for t in TABLES:
                parts[t] += part[t]
    tables = {name: ordered(rows, SORT[name]) for name, rows in {**meta, **parts}.items()}
    for name, build in DERIVED.items():
        tables[name] = build(tables)
    report.add_tables(tables)
    tables["ingest_report"] = report.rows()
    build_store.write({name: table_rows(name, rows) for name, rows in tables.items()}, db)
    report.write(db.with_name("ingest_report.json"))
    return report
