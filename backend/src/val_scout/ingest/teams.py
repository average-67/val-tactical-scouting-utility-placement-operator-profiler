import json
from datetime import UTC, datetime
from typing import Any

from val_scout.dao.profiles import DATA

EPOCH = datetime.min.replace(tzinfo=UTC)

type Tables = dict[str, list[dict[str, Any]]]

ID_COLUMNS = (
    "team_id",
    "team1_id",
    "team2_id",
    "winner_team_id",
    "killer_team",
    "victim_team",
    "latest_team_id",
)
NAME_COLUMNS = ("team_name", "team1_name", "team2_name", "latest_team_name")


def liquipedia_names() -> dict[str, str]:
    return json.loads((DATA / "teams.json").read_text())["names"]


# GRID IDs whose latest names map to one name are one team, kept under the first ID.
def same_teams(games: list[dict[str, Any]], names: dict[str, str]) -> dict[str, str]:
    latest: dict[str, str] = {}
    for g in sorted(games, key=lambda g: (g["started_at"] is not None, g["started_at"] or EPOCH)):
        for a in (1, 2):
            if (gid := g[f"team{a}_id"]) and (name := g[f"team{a}_name"]):
                latest[gid] = names.get(name, name)
    first: dict[str, str] = {}
    for gid, name in sorted(latest.items()):
        first.setdefault(name, gid)
    return {gid: first[name] for gid, name in latest.items() if first[name] != gid}


# Teams take their Liquipedia names (data/teams.json), and a team GRID splits over IDs is joined.
# `games` are the games the aliases come from, when other tables join them from another source.
def rename(
    tables: Tables, names: dict[str, str], games: list[dict[str, Any]] | None = None
) -> None:
    alias = same_teams(tables["games"] if games is None else games, names)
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
                r[c] = names.get(r[c], r[c])
