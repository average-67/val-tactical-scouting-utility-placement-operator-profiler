"""GRID Open Access data loading, once a night: loads what GRID changed since the last good run, only for our teams.

    python grid_open_access_data_loading.py          needs DATABASE_URL and the GRID key VAL_SCOUT_KEY in the environment

It reads no old match and keeps no file: what it must remember is in the database (load_logs, grid_ids, grid_fields).
1. The last good run says until when GRID was asked. This run starts there, one day earlier: GRID can be late.
2. GRID lists the matches changed since then, of the hackathon teams and the teams they met.
3. Only those matches are downloaded, also the ones that were not finished last time.
4. A team a hackathon team met for the first time: its matches since 2025 come too.
5. sync.py writes them, with the same checks as a full update. If anything fails nothing is saved, and the next run starts at the same point.
"""

import json, logging, os, subprocess, sys, tempfile
from collections import Counter
from datetime import UTC, datetime, timedelta
from pathlib import Path

from config import HOME, OPEN_ACCESS, SINCE, TITLE
from pg import psql
from val_scout.core.settings import Settings
from val_scout.openaccess import sync as grid
from val_scout.openaccess.client import CENTRAL, Client

AGAIN = timedelta(days=30)  # a match without a result is asked for again this long
FIELDS = "id startTimeScheduled updatedAt format { name } tournament { name } teams { baseInfo { id name } }"


def column(sql: str) -> set[str]:
    return set(psql(sql).split())


def ids(kind: str, where: str) -> set[str]:
    return column(
        f"select grid_id from data_loading.grid_ids i where kind = '{kind}' and id in ({where})"
    )


def save_fields(folder: Path) -> None:
    psql(
        "\n".join(
            f"insert into data_loading.grid_fields values ('{p.name}', $x${p.read_text(encoding='utf-8')}$x$) on conflict (name) do update set fields = excluded.fields;"
            for p in folder.glob("state*.selection")
        )
    )


def failed(why: dict[str, str]) -> str:
    """GRID's reasons, with our numbers of the matches: its own IDs stay out of the log."""
    return "; ".join(
        f"match {psql(f"select id from data_loading.grid_ids where kind = 'match' and grid_id = '{sid}'").strip() or 'not here yet'}: {reason}"
        for sid, reason in list(why.items())[:5]
    )


def fetch(client: Client | None = None, now: datetime | None = None) -> dict:
    """Downloads into the empty folder OPEN_ACCESS. Gives what `Stage` must know about the matches that are not read."""
    now = now or datetime.now(UTC)
    last = psql(
        "select max(grid_checked_at) from data_loading.load_logs where status = 'completed'"
    )
    if not last.strip():
        sys.exit("This database is empty: fill it once with ./update.sh")
    last = datetime.fromisoformat(last.strip())
    client = client or Client.from_settings(TITLE, Settings.from_env())
    since = datetime.fromisoformat(f"{SINCE}T00:00:00+00:00")
    store = grid.Store(OPEN_ACCESS / TITLE, TITLE)
    fields = store.root / "schema"
    fields.mkdir(parents=True)
    for name, text in (
        x.split("|", 1)
        for x in psql("select name, fields from data_loading.grid_fields").splitlines()
    ):
        (fields / name).write_text(text, encoding="utf-8")
    title = client.title_id(TITLE)
    ours = ids("team", "select id from teams where is_tracked")
    met = f"""select unnest(array[team_1_id, team_2_id]) from matches where status = 'played' and started_at >= '{SINCE}'
        and (team_1_id in (select id from teams where is_tracked) or team_2_id in (select id from teams where is_tracked))"""
    near = ours | ids("team", met)
    never = column(
        "select grid_id from data_loading.grid_ids where kind = 'hackathon match'"
    )  # those files say more
    counts: Counter = Counter()
    why: dict[str, str] = {}  # what GRID answered for a match that could not be read

    def heard(r: logging.LogRecord) -> bool:
        if r.levelno == logging.WARNING and len(r.args or ()) == 2:
            why[r.args[0]] = str(r.args[1]).replace(r.args[0], "")
        return True

    grid.log.addFilter(heard)

    def listed(teams: set[str], start: datetime | None) -> dict:
        window = ("startTimeScheduled", start) if start else ("updatedAt", last - grid.OVERLAP)
        pages = grid.Lister(client, FIELDS, title, window, teams=frozenset(teams)).pages()
        found = {n["id"]: n for page in pages for n in page if not n.get("closed")}
        return {
            sid: n
            for sid, n in found.items()
            if sid not in never and (grid._of(n, ours) or n["startTimeScheduled"] >= SINCE)
        }

    def download(catalog: dict) -> None:
        store.save_catalog(catalog)
        if todo := grid.due(catalog, store, now):
            grid._fetch(client, store, todo, grid._started(catalog, now) or todo, counts)

    catalog = listed(near, None)
    waiting = ids(
        "match",
        f"select id from matches where (status = 'planned' and started_at < '{now}') or (excluded_reason in ('not finished', 'no game data') and started_at > '{now - AGAIN}')",
    )
    for sid in sorted(waiting - catalog.keys() - never):
        answer = client.ask(CENTRAL, f"query {{ series(id: {json.dumps(sid)}) {{ {FIELDS} }} }}")
        if node := answer["data"].get("series"):
            catalog[sid] = node
    download(catalog)

    played = [n for sid, n in catalog.items() if grid.finished(store.state(sid))]
    new = {
        t["baseInfo"]["id"]
        for n in played
        if grid._of(n, ours) and n["startTimeScheduled"] >= SINCE
        for t in n["teams"]
    } - near
    if new:
        near |= new
        download(catalog | listed(new, since))
    # a match that is here and could not be read again stays as it is
    here = ids("match", "select id from matches where status = 'played'")
    has_state = lambda sid: ((store.state(sid) or {}).get("data") or {}).get("seriesState")
    catalog = {sid: n for sid, n in store.catalog().items() if sid not in here or has_state(sid)}
    store.save_catalog(catalog)
    # one match that could not be read: the next run starts at the same point again, for a month at most
    checked = last if counts["failed"] and last > now - AGAIN else now
    store.save_meta({"listed_at": now.isoformat()})
    save_fields(fields)
    said = (
        [
            f"matches that could not be read: {counts['failed']}, the next run tries again ({failed(why)})"
        ]
        if counts["failed"]
        else []
    )
    said += [f"{len(new)} teams met for the first time"] if new else []
    return {
        "matches": len(catalog),
        "ours": ours,
        "near": near,
        "teams": {
            int(i): n
            for i, n in (x.split("|", 1) for x in psql("select id, name from teams").splitlines())
        },
        "checked": checked.isoformat(),
        "said": "; ".join(said),
    }


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        env = os.environ | {"DATABASE_FILES": tmp, "GRID_OA_DIR": f"{tmp}/grid"}
        raise SystemExit(
            subprocess.run([sys.executable, HOME / "sync.py", "--only-new"], env=env).returncode
        )
