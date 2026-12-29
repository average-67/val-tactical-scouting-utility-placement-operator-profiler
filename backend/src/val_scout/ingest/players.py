import re
from collections import defaultdict
from typing import Any

type Row = dict[str, Any]
type Tables = dict[str, list[Row]]

ID_COLUMNS = ("player_id", "killer_id", "victim_id", "attacker_id")
# Who played under an account name, by team: the line-ups and agents of those days on Liquipedia.
REAL = {
    ("G2 Esports", "Player 1"): "BABYBAY",
    ("FlyQuest RED", "BOT9"): "Bob",
    ("YFP X", "BOT8"): "scaryshark",
}
ACCOUNT = re.compile(r"(player|bot|esub|username)\s*\d*", re.IGNORECASE)
STAND_IN = "Stand-in"  # an account name nobody could place


# IDs of one person, by the ID to keep: a named account, or two IDs with one handle in one team
# that never played the same map. GRID numbers a repeated handle ("nicky", "nicky1").
def same_players(rosters: list[Row]) -> dict[str, str]:
    maps: dict[str, set[str]] = defaultdict(set)
    ids: dict[tuple[str, str], list[str]] = defaultdict(list)
    by_name: dict[tuple[str, str], str] = {}
    for r in rosters:
        player, name = r["player_id"], (r["player_name"] or "").strip()
        maps[player].add(r["game_id"])
        by_name[r["team_name"], name] = player
        key = re.sub(r"\d+$", "", name.casefold())
        if key and not ACCOUNT.fullmatch(name) and player not in ids[r["team_id"], key]:
            ids[r["team_id"], key].append(player)
    alias = {
        by_name[team, account]: by_name[team, real]
        for (team, account), real in REAL.items()
        if (team, account) in by_name and (team, real) in by_name
    }
    for first, *others in ids.values():
        keep = alias.get(first, first)
        for player in others:
            if player != keep and player not in alias and not maps[player] & maps[keep]:
                alias[player] = keep
                maps[keep] |= maps[player]
    return alias


def join_players(tables: Tables, alias: dict[str, str]) -> None:
    for r in tables.get("rosters", []):
        name = (r["player_name"] or "").strip()
        r["player_name"] = REAL.get((r["team_name"], name)) or (
            STAND_IN if ACCOUNT.fullmatch(name) else name or None
        )
    if "players" in tables:  # one row per person
        tables["players"] = [r for r in tables["players"] if r["player_id"] not in alias]
    for rows in tables.values():
        columns = [c for c in ID_COLUMNS if rows and c in rows[0]]
        for r in rows if columns else ():
            for c in columns:
                r[c] = alias.get(r[c], r[c])
