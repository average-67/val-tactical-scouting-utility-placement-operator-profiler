import json
from datetime import UTC, datetime
from typing import Any

from val_scout.dao.profiles import DATA

EPOCH = datetime.min.replace(tzinfo=UTC)

type Tables = dict[str, list[dict[str, Any]]]

ID_COLUMNS = (
    "team_id",
    "opp_id",
    "team1_id",
    "team2_id",
    "winner_team_id",
    "killer_team",
    "victim_team",
    "attacker_team",
    "latest_team_id",
)
NAME_COLUMNS = ("team_name", "opp_name", "team1_name", "team2_name", "latest_team_name")


def liquipedia_names() -> dict[str, str]:
    return json.loads((DATA / "teams.json").read_text(encoding="utf-8"))["names"]


# GRID IDs whose latest names map to one name are one team, kept under the first ID.
def same_teams(games: list[dict[str, Any]], names: dict[str, str]) -> dict[str, str]:
    latest: dict[str, str] = {}
    for g in sorted(
        games, key=lambda game: (game["started_at"] is not None, game["started_at"] or EPOCH)
    ):
        for a in (1, 2):
            if (gid := g[f"team{a}_id"]) and (name := g[f"team{a}_name"]):
                latest[gid] = names.get(name, name.strip())
    first: dict[str, str] = {}
    for gid, name in sorted(latest.items()):
        first.setdefault(name, gid)
    return {gid: first[name] for gid, name in latest.items() if first[name] != gid}


def rename(tables: Tables, names: dict[str, str], alias: dict[str, str] | None = None) -> None:
    alias = same_teams(tables["games"], names) if alias is None else alias
    for rows in tables.values():
        if not rows:
            continue
        ids = [c for c in ID_COLUMNS if c in rows[0]]
        shown = [c for c in NAME_COLUMNS if c in rows[0]]
        if not (alias and ids) and not shown:
            continue
        for r in rows:
            for c in ids:
                r[c] = alias.get(r[c], r[c])
            for c in shown:
                r[c] = names.get(r[c], r[c] and r[c].strip())
