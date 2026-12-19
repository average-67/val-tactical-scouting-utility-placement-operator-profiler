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
    "attacker_team",
    "latest_team_id",
)
NAME_COLUMNS = ("team_name", "team1_name", "team2_name", "latest_team_name")


def liquipedia_names() -> dict[str, str]:
    return json.loads((DATA / "teams.json").read_text())["names"]


# GRID IDs whose latest names map to one name are one team, kept under the first ID.
def same_teams(
    games: list[dict[str, Any]], names: dict[str, str], preferred: frozenset[str] = frozenset()
) -> dict[str, str]:
    latest: dict[str, str] = {}
    for g in sorted(games, key=lambda g: (g["started_at"] is not None, g["started_at"] or EPOCH)):
        for a in (1, 2):
            if (gid := g[f"team{a}_id"]) and (name := g[f"team{a}_name"]):
                latest[gid] = names.get(name, name)
    first: dict[str, str] = {}
    for gid, name in sorted(latest.items(), key=lambda item: (item[0] not in preferred, item[0])):
        first.setdefault(name, gid)
    return {gid: first[name] for gid, name in latest.items() if first[name] != gid}


# The aliases of a second source's rows, once the starter's rows are renamed: its IDs join the
# starter's team of the same name, and the starter's own IDs never move.
def joined_aliases(
    starter: list[dict[str, Any]], other: list[dict[str, Any]], names: dict[str, str]
) -> dict[str, str]:
    ids = frozenset(g[f"team{a}_id"] for g in starter for a in (1, 2) if g[f"team{a}_id"])
    pooled = same_teams([*starter, *other], names, ids)
    return {gid: to for gid, to in pooled.items() if gid not in ids}


# Teams take their Liquipedia names (data/teams.json), and a team GRID splits over IDs is joined.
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
                r[c] = names.get(r[c], r[c])
