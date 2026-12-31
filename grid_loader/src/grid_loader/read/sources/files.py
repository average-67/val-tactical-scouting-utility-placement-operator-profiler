import json
from compression import zstd
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from grid_loader.read.sources import hackathon, open_access
from grid_loader.rows.identity import split_academies
from grid_loader.rows.update import Found
from grid_loader.settings import OPPONENTS_SINCE

if TYPE_CHECKING:
    from pathlib import Path

    from grid_loader.read.models import Game, Listing, State
    from grid_loader.settings import Folders

DAY = timedelta(days=1)


def read(folders: Folders) -> Found:
    lists = hackathon.read(folders.hackathon)
    folder = folders.open_access
    if folder is None:
        return Found(
            games=lists.games,
            listings={},
            states={},
            checked_at=max(g.started_at for g in lists.games),
            hackathon=lists,
            said=["only the hackathon's matches: there is no Open Access folder"],
        )
    nodes = _unpacked(folder / "catalog.json.zst")["series"]
    listings = {sid: found for sid, node in nodes.items() if (found := open_access.listing(node))}
    near = _near(listings, lists.teams)
    states: dict[str, State | None] = {}
    games: list[Game] = []
    for path in sorted((folder / "state").glob("*.json.zst")):
        sid = path.name.split(".", 1)[0]
        if sid not in near:
            continue
        state = open_access.state(sid, listings[sid], _unpacked(path))
        states[sid] = state
        if state and sid not in lists.feeds:
            games += state.games
            state.games.clear()
    split_academies(games)
    wanted = open_access.wanted(games, lists.teams, OPPONENTS_SINCE)
    synced = json.loads((folder / "sync.json").read_text(encoding="utf-8"))
    return Found(
        games=[*lists.games, *wanted],
        listings=listings,
        states=states,
        checked_at=datetime.fromisoformat(synced["listed_at"]),
        hackathon=lists,
    )


def fields(folders: Folders) -> dict[str, str]:
    if folders.open_access is None:
        return {}
    found = (folders.open_access / "schema").glob("state*.selection")
    return {path.name: path.read_text(encoding="utf-8") for path in found}


def _near(listings: dict[str, Listing], ours: frozenset[str]) -> set[str]:
    recent = {sid for sid, found in listings.items() if found.starts_at >= OPPONENTS_SINCE - DAY}
    met = ours.union(
        *(listings[sid].teams for sid in recent if not ours.isdisjoint(listings[sid].teams))
    )
    return {
        sid
        for sid, found in listings.items()
        if not (met if sid in recent else ours).isdisjoint(found.teams)
    }


def _unpacked(path: Path) -> Any:
    with zstd.open(path, "rt", encoding="utf-8") as text:
        return json.load(text)
