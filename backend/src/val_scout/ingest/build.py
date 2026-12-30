# The tables hold licensed data and live in `.cache/` (git-ignored); never commit or upload them.

import csv
import hashlib
import logging
import pickle
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from pathlib import Path
from typing import TYPE_CHECKING, Any, NamedTuple

from val_scout.core.minimaps import MAP_ALIASES
from val_scout.core.rules import ECO_LOADOUT, HALF_LOADOUT
from val_scout.dao import build_store
from val_scout.dao.build_schema import metadata
from val_scout.ingest.game import read_series
from val_scout.ingest.open_access import OpenAccessSource, fill_patches
from val_scout.ingest.overlap import OverlapCheck
from val_scout.ingest.players import join_players, same_players
from val_scout.ingest.report import IngestReport
from val_scout.ingest.rows import SeriesRows
from val_scout.ingest.teams import liquipedia_names, rename, same_teams, split_academies

if TYPE_CHECKING:
    from collections import Counter
    from collections.abc import Callable, Iterable, Iterator

type Row = dict[str, Any]
type Tables = dict[str, list[Row]]

log = logging.getLogger("val_scout")

TABLES = [name for name in SeriesRows.__dataclass_fields__ if name != "stats"]

# Most queries filter by team, then game, then round.
SORT = {
    "games": ["started_at", "game_id"],
    "rosters": ["game_id", "team_id", "player_id"],
    "players": ["player_id"],
    "rounds": ["team_id", "game_id", "round"],
    "loadouts": ["team_id", "game_id", "round", "player_id"],
    "kills": ["killer_team", "game_id", "round", "t", "killer_id", "victim_id"],
    "plants": ["team_id", "game_id", "round", "t", "player_id"],
    "sniper_positions": ["team_id", "game_id", "round", "t", "player_id"],
    "attacker_positions": ["team_id", "game_id", "round", "window_end", "player_id"],
    "abilities": ["team_id", "game_id", "round", "t", "player_id", "ability"],
    "vetoes": ["series_id", "seq"],
    "defender_positions": ["team_id", "game_id", "round", "window_end", "player_id"],
    "damage_events": ["attacker_team", "game_id", "round", "t", "attacker_id", "victim_id"],
    "orb_captures": ["team_id", "game_id", "round", "t", "player_id"],
    "defuses": ["team_id", "game_id", "round", "t", "player_id", "step"],
    "spike_events": ["team_id", "game_id", "round", "t", "player_id", "action"],
    "round_times": ["game_id", "round"],
    "round_clock": ["game_id", "round", "t"],
    "timeouts": ["game_id", "round", "t"],
}
# the tables made from the base ones, and the side picks, in the order their rows are stored
MERGED_SORT = {
    **SORT,
    "game_team": ["team_id", "started_at", "game_id"],
    "team_round": ["team_id", "game_id", "round"],
    "series_team": ["team_id", "started_at", "series_id"],
    "comps": ["team_id", "game_id"],
    "side_choices": ["series_id", "seq"],
}


CAST: dict[str, Callable[[Any], Any]] = {
    "String": str,
    "Integer": int,
    "BigInteger": int,
    "Double": float,
    "Boolean": bool,
    "DateTime": lambda v: v,
}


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


# The first side change is usually round 13, but must be read rather than assumed.
def pistols(rounds: Iterable[Row]) -> set[tuple[Any, Any, Any]]:
    by_game: dict[tuple, list[Row]] = defaultdict(list)
    for r in rounds:
        by_game[r["game_id"], r["team_id"]].append(r)
    marked = set()
    for (game, team), unsorted in by_game.items():
        found = sorted(unsorted, key=lambda row: (row["round"] is None, row["round"]))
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


# Buy types use the team's loadout value at the end of the buy phase, in credits.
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
        elif total is None:
            buy = None  # unknown, never a full buy
        elif total < ECO_LOADOUT:
            buy = "eco"
        elif total < HALF_LOADOUT:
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


# Order matters: later tables read earlier ones.
DERIVED: dict[str, Callable[[Tables], list[Row]]] = {
    "game_team": game_team,
    "team_round": team_round,
    "series_team": series_team,
    "comps": comps,
    "casts": casts,
}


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


# the modules that turn one feed into rows: a change to any of them reads every feed again
READERS = (
    "game.py",
    "stream.py",
    "metrics.py",
    "rows.py",
    "damage.py",
    "events.py",
    "../core/abilities.py",
)


def reader_digest() -> str:
    here = Path(__file__).parent
    return hashlib.sha256(b"".join((here / name).read_bytes() for name in READERS)).hexdigest()


class SeriesJob(NamedTuple):
    series_id: str
    feed: Path
    supplement: Path | None
    valid: frozenset[str]
    cache: Path
    code: str

    def key(self) -> tuple:
        files = [
            (p.stat().st_size, p.stat().st_mtime_ns)
            for p in (self.feed, self.supplement)
            if p and p.exists()
        ]
        return self.code, files, sorted(self.valid)


# A series' rows depend only on its job's key, so a rerun reads them back from the cache; the
# cache is ours, written beside the build database in `.cache/`.
def series_rows(job: SeriesJob) -> tuple[Tables, Counter]:
    path, key = job.cache / f"{job.series_id}.pickle", job.key()
    if path.exists():
        with path.open("rb") as f:
            kept_key, found = pickle.load(f)  # noqa: S301 (our own cache file, never downloaded)
        if kept_key == key:
            return found
    part = read_series(job.series_id, job.feed, job.supplement, set(job.valid))
    found = ({t: getattr(part, t) for t in TABLES}, part.stats)
    tmp = path.with_suffix(".tmp")
    with tmp.open("wb") as f:
        pickle.dump((key, found), f, protocol=pickle.HIGHEST_PROTOCOL)
    tmp.replace(path)
    return found


# The biggest feeds start first so none is left running alone at the end; results come back in
# the catalog's order, so the tables are the same as with any schedule.
def _in_order(pool: ProcessPoolExecutor, jobs: list[SeriesJob]) -> list[tuple[Tables, Counter]]:
    by_size = sorted(range(len(jobs)), key=lambda i: -jobs[i].feed.stat().st_size)
    done = pool.map(series_rows, [jobs[i] for i in by_size])
    found = dict(zip(by_size, done, strict=True))
    return [found[i] for i in range(len(jobs))]


# Fixture catalog CSVs can lack columns, which are stored as null.
def table_rows(name: str, rows: list[Row]) -> Iterator[tuple]:
    columns = [c for c in metadata.tables[name].columns if c.name != "source"]
    names = {c.name for c in columns}
    if extra := {k for r in rows for k in r} - names - {"source"}:
        msg = f"{name}: columns missing from the schema: {extra}"
        raise ValueError(msg)
    kinds = [(c.name, CAST[type(c.type).__name__]) for c in columns]
    for r in rows:
        values = [r.get(name) for name, _ in kinds]
        yield (
            *(v if v is None else kind(v) for v, (_, kind) in zip(values, kinds, strict=True)),
            r.get("source", "grid"),
        )


def release_map_names(tables: Tables) -> None:
    for name in ("games", "game_team", "team_round", "vetoes", "side_choices"):
        for row in tables.get(name, []):
            row["map"] = MAP_ALIASES.get(row["map"], row["map"])


def open_access_rows(folder: Path | None, listed: set[str], check: OverlapCheck) -> Tables | None:
    if folder is None or not (folder / "catalog.json.zst").is_file():
        log.info("open access folder not found (%s): second source skipped", folder)
        return None
    return OpenAccessSource(folder).read(listed, check.add)


def _teams(games: list[Row]) -> set[str]:
    return {g[f"team{a}_id"] for g in games for a in (1, 2)} - {None}


# the series of a second source in which a team of the starter data plays; with `opponents_since`
# also every series, from that day on, of the teams they met
def of_starter_teams(
    extra: Tables, starter: list[Row], opponents_since: datetime | None = None
) -> Tables:
    ours = _teams(starter)
    games = [g for g in extra["games"] if _teams([g]) & ours]
    if opponents_since is not None:
        late = [g for g in extra["games"] if g["started_at"] and g["started_at"] >= opponents_since]
        near = ours | _teams([g for g in late if _teams([g]) & ours])
        games += [g for g in late if not _teams([g]) & ours and _teams([g]) & near]
    kept = {g[key] for g in games for key in ("series_id", "game_id")}
    return {
        name: [r for r in rows if r.get("series_id", r.get("game_id")) in kept]
        for name, rows in extra.items()
    }


def add_open_access(
    tables: Tables, extra: Tables, check: OverlapCheck, report: IngestReport
) -> None:
    report.add_open_access(extra, check.compare(tables))
    log.info(
        "open access: %d series already in grid skipped",
        report.counts["open_access:series_in_starter_data"],
    )
    log.info("open access: %d games added", len(extra["games"]))
    known = [(g["started_at"], g["patch"]) for g in (*tables["games"], *extra["games"])]
    fill_patches(extra, [k for k in known if k[0] is not None and k[1] is not None])
    for name, rows in extra.items():
        tables[name] = ordered([*tables.get(name, []), *rows], MERGED_SORT[name])


def ingest(
    data: Path,
    db: Path,
    workers: int = 1,
    open_access: Path | None = None,
    opponents_since: datetime | None = None,
) -> IngestReport:
    meta = catalog(data)
    games = meta["games"]
    report = IngestReport()
    listed = read_csv(data / "meta" / "games.csv")
    report.add_catalog(listed, games)
    valid = {g["game_id"] for g in games}
    counted: dict[str, set[str]] = defaultdict(set)
    for row in games:
        counted[row["series_id"]] |= {row["game_id"]} & valid
    cache, code = db.with_name("series"), reader_digest()
    cache.mkdir(parents=True, exist_ok=True)
    jobs = {}
    for row in games:
        supplement = data / row["ability_supplement"] if row["ability_supplement"] else None
        sid = row["series_id"]
        job = SeriesJob(sid, data / row["file"], supplement, frozenset(counted[sid]), cache, code)
        jobs.setdefault(sid, job)
    parts: Tables = {t: [] for t in TABLES}
    with ProcessPoolExecutor(workers) as pool:
        for part, stats in _in_order(pool, list(jobs.values())):
            report.add_series(stats)
            for t in TABLES:
                parts[t] += part[t]
    found = {**meta, **parts}
    check = OverlapCheck()
    extra = open_access_rows(open_access, {g["series_id"] for g in listed}, check)
    names = liquipedia_names()
    # both sources share their IDs. A second source's team that only has a starter team's name is
    # another one: "University War" plays Challengers, its women's team Game Changers.
    alias = same_teams(found["games"], names)
    if extra:
        split_academies(extra)
    for rows in (found, extra or {}, check.seen):
        rename(rows, names, alias)
    extra = extra and of_starter_teams(extra, found["games"], opponents_since)
    people = same_players([*found["rosters"], *(extra["rosters"] if extra else [])])
    for rows in (found, extra or {}, check.seen):
        join_players(rows, people)
        release_map_names(rows)
    tables = {name: ordered(rows, SORT[name]) for name, rows in found.items()}
    for name, build in DERIVED.items():
        tables[name] = build(tables)
    report.add_checks(tables["games"], tables["vetoes"])
    report.add_tables(tables)
    if extra is not None:
        add_open_access(tables, extra, check, report)
    tables["ingest_report"] = report.rows()
    build_store.write({name: table_rows(name, tables.pop(name)) for name in list(tables)}, db)
    report.write(db.with_name("ingest_report.json"))
    return report
