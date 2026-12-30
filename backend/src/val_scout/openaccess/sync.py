# Writes outside the repository: nothing here may reach git, an export or the app (terms 5.2).

import csv
import hashlib
import itertools
import json
import logging
import time
from collections import Counter
from compression import zstd
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from val_scout.openaccess.client import CENTRAL, STATE, Json, OpenAccessError, Schema

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator
    from pathlib import Path

    from val_scout.openaccess.client import Client

log = logging.getLogger("val_scout")

PAGE = 50
NODE_DEPTH = 3
# A rerun lists the series Central Data changed since the last run (less OVERLAP), and fetches a
# series again while it is unfinished and scheduled this recently: older unfinished ones were
# cancelled or not covered.
RECENT = timedelta(days=30)
OVERLAP = timedelta(days=1)
PROGRESS = 100
PROBES = 30  # series a version's field checks go round: 30 x 6 a minute is over GRID's 180
SERIES_GAP_S = 11  # GRID allows 6 requests a minute on one series


# the probe series in turn, each asked at most once per SERIES_GAP_S: a rare data model version
# has few probes, and waiting here is shorter than GRID's one-minute refusal
def _paced(probes: list[str]) -> Iterator[str]:
    last: dict[str, float] = {}
    for sid in itertools.cycle(probes):
        time.sleep(max(0.0, last.get(sid, -SERIES_GAP_S) + SERIES_GAP_S - time.monotonic()))
        last[sid] = time.monotonic()
        yield sid


def _at(text: str | None) -> datetime | None:
    return datetime.fromisoformat(text) if text else None


@dataclass(frozen=True, slots=True)
class Store:
    root: Path
    title: str
    teams: frozenset[str] | None = None  # fetch only series of these teams
    opponents_since: datetime | None = None  # and of every team they met since this day

    @staticmethod
    def _read(path: Path) -> Json | None:
        if not path.is_file():
            return None
        with zstd.open(path, "rt", encoding="utf-8") as f:
            return json.load(f)

    @staticmethod
    def _write(path: Path, value: Json) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        with zstd.open(tmp, "wt", encoding="utf-8") as f:
            json.dump(value, f)
        tmp.replace(path)

    def catalog(self) -> dict[str, Json]:
        return (self._read(self.root / "catalog.json.zst") or {}).get("series", {})

    def save_catalog(self, series: dict[str, Json]) -> None:
        self._write(self.root / "catalog.json.zst", {"series": series})

    def state(self, series_id: str) -> Json | None:
        return self._read(self.root / "state" / f"{series_id}.json.zst")

    def save_state(self, series_id: str, value: Json) -> None:
        self._write(self.root / "state" / f"{series_id}.json.zst", value)

    def stored(self) -> set[str]:
        return {p.name.removesuffix(".json.zst") for p in (self.root / "state").glob("*.json.zst")}

    def meta(self) -> Json:
        path = self.root / "sync.json"
        return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}

    def save_meta(self, meta: Json) -> None:
        self.root.mkdir(parents=True, exist_ok=True)
        (self.root / "sync.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    def save_schema(self, name: str, introspection: Json) -> None:
        self._write(self.root / "schema" / f"{name}.json.zst", introspection)

    # what this key may read of a schema, found once per schema version (Client.allowed)
    def _selection_path(self, name: str, schema: Json) -> Path:
        digest = hashlib.sha256(json.dumps(schema, sort_keys=True).encode()).hexdigest()
        return self.root / "schema" / f"{name}.{digest[:16]}.selection"

    def selection(self, name: str, schema: Json, find: Callable[[], str]) -> str:
        path = self._selection_path(name, schema)
        if not path.is_file():
            self.save_selection(name, schema, find())
        return path.read_text(encoding="utf-8")

    def save_selection(self, name: str, schema: Json, text: str) -> None:
        path = self._selection_path(name, schema)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")


def finished(state: Json | None) -> bool:
    series = ((state or {}).get("data") or {}).get("seriesState") or {}
    return bool(series.get("finished"))


def starter_teams(data_dir: Path, title: str) -> frozenset[str]:
    with (data_dir / "meta/games.csv").open(newline="", encoding="utf-8") as f:
        rows = [row for row in csv.DictReader(f) if row["title"] == title]
    return frozenset(row[side] for row in rows for side in ("team1_id", "team2_id"))


def _of(node: Json, teams: frozenset[str]) -> bool:
    return any((t.get("baseInfo") or {}).get("id") in teams for t in node.get("teams") or [])


def _wanted(catalog: dict[str, Json], store: Store) -> frozenset[str] | None:
    if store.teams is None or store.opponents_since is None:
        return store.teams
    met = [
        node["teams"]
        for node in catalog.values()
        if (start := _at(node.get("startTimeScheduled"))) is not None
        and start >= store.opponents_since
        and _of(node, store.teams)
    ]
    return store.teams | {t["baseInfo"]["id"] for teams in met for t in teams}


# A series is fetched when it has started and has no stored state yet, or when its stored state
# is unfinished and it was scheduled within RECENT.
def due(catalog: dict[str, Json], store: Store, now: datetime) -> list[str]:
    stored, teams = store.stored(), _wanted(catalog, store)
    out = []
    for sid, node in sorted(catalog.items(), key=lambda kv: kv[1].get("startTimeScheduled") or ""):
        start = _at(node.get("startTimeScheduled"))
        if start is None or start > now or (teams is not None and not _of(node, teams)):
            continue
        if sid not in stored or (start > now - RECENT and not finished(store.state(sid))):
            out.append(sid)
    return out


# `window`: a SeriesFilter time field, `startTimeScheduled` on a first run, `updatedAt` after
def _list_query(  # noqa: PLR0913, PLR0917 (one part of the query each)
    node: str,
    title_id: str,
    window: tuple[str, datetime] | None,
    after: str | None,
    page: int = PAGE,
    teams: frozenset[str] | None = None,
) -> str:
    since = f", {window[0]}: {{gte: {json.dumps(window[1].isoformat())}}}" if window else ""
    if teams is not None:
        since += f", teamIds: {{in: {json.dumps(sorted(teams))}}}"
    cursor = f", after: {json.dumps(after)}" if after else ""
    return (
        f"query {{ allSeries(first: {page}{cursor}, orderBy: StartTimeScheduled, "
        f"orderDirection: ASC, filter: {{titleIds: {{in: [{json.dumps(title_id)}]}}{since}}}) "
        f"{{ totalCount pageInfo {{ hasNextPage endCursor }} "
        f"edges {{ node {{ {node} }} }} }} }}"
    )


def _state_query(series_id: str, selection: str) -> str:
    return f"query {{ seriesState(id: {json.dumps(series_id)}) {{ {selection} }} }}"


# series that should have a state by now, oldest first; the last is the newest
def _started(catalog: dict[str, Json], now: datetime) -> list[str]:
    starts = {sid: _at(node.get("startTimeScheduled")) for sid, node in catalog.items()}
    started = [(t, sid) for sid, t in starts.items() if t is not None and t < now - OVERLAP]
    return [sid for _, sid in sorted(started)]


# what a series closed to this key still shows, to keep its place in the list
MINIMAL = "id startTimeScheduled"
SAVE_EVERY = 20  # pages between catalog saves: an interrupted first run resumes from there


@dataclass(slots=True)
class Lister:
    client: Client
    fields: str
    title_id: str
    window: tuple[str, datetime] | None
    # the fields of `fields` a query (given a selection) may read: a field closed on some
    # tournaments only shows up on their series, and is then dropped for every series
    narrow: Callable[[Callable[[str], str]], str] | None = None
    teams: frozenset[str] | None = None  # list only series of these teams

    def _wrap(self, after: str | None) -> Callable[[str], str]:
        return lambda fields: _list_query(
            fields, self.title_id, self.window, after, page=1, teams=self.teams
        )

    def _page(self, fields: str, after: str | None, first: int) -> Json:
        text = _list_query(fields, self.title_id, self.window, after, page=first, teams=self.teams)
        return self.client.ask(CENTRAL, text)["data"]["allSeries"]

    # `first` series after `after`, the last one's cursor and whether more follow. A page the
    # key may not read is halved until the closed series is alone; then the fields closed on it
    # are dropped, and a series still refused keeps MINIMAL.
    def take(self, after: str | None, first: int) -> tuple[list[Json], str | None, bool]:
        try:
            page = self._page(self.fields, after, first)
        except OpenAccessError as e:
            if not e.denied:
                raise
            if first == 1:
                fields = self.narrow(self._wrap(after)) if self.narrow else self.fields
                if fields and fields != self.fields:
                    self.fields = fields
                    return self.take(after, first)
                page = self._page(MINIMAL, after, 1)
                for edge in page["edges"]:
                    edge["node"]["closed"] = True
                    log.warning("series %s: only %s open to this key", edge["node"]["id"], MINIMAL)
            else:
                half = first // 2
                nodes, cursor, more = self.take(after, half)
                if not more:
                    return nodes, cursor, more
                rest, cursor, more = self.take(cursor, first - half)
                return nodes + rest, cursor, more
        info = page["pageInfo"]
        nodes = [edge["node"] for edge in page["edges"]]
        return nodes, info["endCursor"], info["hasNextPage"]

    def pages(self) -> Iterator[list[Json]]:
        after, more = None, True
        while more:
            nodes, after, more = self.take(after, PAGE)
            yield nodes
            if after is None:
                return


@dataclass(slots=True)
class StateFields:
    """The state fields this key may read, per data model version (GRID drops and adds fields
    between versions). One version's checks rotate over PROBES series: GRID allows 6/min on one."""

    client: Client
    store: Store
    schema_json: Json
    schema: Schema
    started: list[str]
    by_version: dict[str, str] = field(default_factory=dict)
    versions: dict[str, str | None] = field(default_factory=dict)

    def version(self, series_id: str) -> str | None:
        if series_id not in self.versions:
            try:
                answer = self.client.ask(STATE, _state_query(series_id, "version"))
                state = (answer.get("data") or {}).get("seriesState") or {}
                self.versions[series_id] = str(state["version"]) if state.get("version") else None
            except OpenAccessError:
                self.versions[series_id] = None
        return self.versions[series_id]

    # series of the same version, nearest in time first
    def _probes(self, series_id: str, version: str) -> list[str]:
        at = self.started.index(series_id) if series_id in self.started else len(self.started)
        near = sorted(range(len(self.started)), key=lambda i: abs(i - at))[: PROBES * 3]
        same = [self.started[i] for i in near if self.version(self.started[i]) == version]
        return [series_id, *[sid for sid in same if sid != series_id][: PROBES - 1]]

    def of(self, series_id: str) -> str:
        version = self.version(series_id)
        if version is None:
            msg = f"series {series_id}: no state version"
            raise OpenAccessError(msg)
        if version not in self.by_version:
            probes = _paced(self._probes(series_id, version))
            self.by_version[version] = self.store.selection(
                f"state-v{version}",
                self.schema_json,
                lambda: self.client.allowed(
                    STATE,
                    lambda s: _state_query(next(probes), s),
                    self.schema,
                    self.schema.child("seriesState"),
                ),
            )
        return self.by_version[version]


# the series to list: a first run from the start (or `since`), a first run that stopped from its
# first closed or else latest series, a rerun what Central Data changed since the last run
def _window(
    store: Store, catalog: dict[str, Json], since: datetime | None
) -> tuple[str, datetime] | None:
    if since:
        return "startTimeScheduled", since
    if last := _at(store.meta().get("listed_at")):
        return "updatedAt", last - OVERLAP
    starts = {sid: t for sid, n in catalog.items() if (t := _at(n.get("startTimeScheduled")))}
    closed = [starts[sid] for sid, n in catalog.items() if n.get("closed") and sid in starts]
    resume = min(closed) if closed else max(starts.values(), default=None)
    return ("startTimeScheduled", resume) if resume else None


def _list(
    client: Client, store: Store, since: datetime | None, now: datetime, counts: Counter
) -> dict[str, Json]:
    central = client.schema(CENTRAL)
    store.save_schema("central", central)
    schema = Schema.of(central, store.title)
    title_id = client.title_id(store.title)
    node_type = schema.child("node", schema.child("edges", schema.child("allSeries")))

    def narrow(wrap: Callable[[str], str]) -> str:
        found = client.allowed(CENTRAL, wrap, schema, node_type, NODE_DEPTH)
        store.save_selection("central", central, found)
        return found

    fields = store.selection(
        "central", central, lambda: narrow(lambda s: _list_query(s, title_id, None, None, page=1))
    )
    catalog = store.catalog()
    lister = Lister(client, fields, title_id, _window(store, catalog, since), narrow)
    for i, nodes in enumerate(lister.pages(), 1):
        catalog |= {str(n["id"]): n for n in nodes}
        counts["listed"] += len(nodes)
        if shut := sum(bool(n.get("closed")) for n in nodes):
            counts["closed"] += shut
        if i % SAVE_EVERY == 0:
            store.save_catalog(catalog)
            log.info("listed %d series", counts["listed"])
    store.save_catalog(catalog)
    store.save_meta({**store.meta(), "listed_at": now.isoformat(), "series": len(catalog)})
    return catalog


def _fetch(
    client: Client,
    store: Store,
    todo: list[str],
    started: list[str],
    counts: Counter,
) -> None:
    state = client.schema(STATE)
    store.save_schema("state", state)
    fields = StateFields(client, store, state, Schema.of(state, store.title), started)
    # the newest series' fields serve every series that accepts them
    try:
        newest = fields.of(started[-1])
    except OpenAccessError as e:
        log.warning("series %s: %s; each series asks for its own fields", started[-1], e)
        newest = None
    for i, sid in enumerate(todo, 1):
        try:
            selection = newest or fields.of(sid)
            try:
                out = client.ask(STATE, _state_query(sid, selection))
            except OpenAccessError as e:
                if e.denied or not e.rejected:
                    raise
                selection = fields.of(sid)  # an older or newer data model: its own fields
                out = client.ask(STATE, _state_query(sid, selection))
        except OpenAccessError as e:
            counts["denied" if e.denied else "failed"] += 1
            log.warning("series %s: %s", sid, e)
            continue
        store.save_state(sid, {"fetched_at": datetime.now(UTC).isoformat(), **out})
        counts["finished" if finished(out) else "unfinished"] += 1
        if i % PROGRESS == 0:
            log.info("fetched %d of %d", i, len(todo))


def sync(
    client: Client,
    store: Store,
    *,
    since: datetime | None = None,
    limit: int | None = None,
    now: datetime | None = None,
) -> Counter:
    now = now or datetime.now(UTC)
    counts: Counter = Counter()
    catalog = _list(client, store, since, now, counts)
    todo = due(catalog, store, now)[:limit]
    log.info(
        "%d series listed, %d in the catalog, %d to fetch",
        counts["listed"],
        len(catalog),
        len(todo),
    )
    if todo and (started := _started(catalog, now)):
        _fetch(client, store, todo, started, counts)
    store.save_meta({**store.meta(), "synced_at": now.isoformat(), "states": len(store.stored())})
    return counts


def status(store: Store) -> dict[str, int | str | None]:
    meta = store.meta()
    stored = store.stored()
    return {
        "dir": str(store.root),
        "series": len(store.catalog()),
        "states": len(stored),
        "listed_at": meta.get("listed_at"),
        "synced_at": meta.get("synced_at"),
    }
