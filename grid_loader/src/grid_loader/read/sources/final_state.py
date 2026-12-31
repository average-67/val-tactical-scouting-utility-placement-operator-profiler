import json
from collections import Counter
from typing import TYPE_CHECKING, Any

from grid_loader.read.models import PlayerRound, RoundNumbers

if TYPE_CHECKING:
    from grid_loader.read.models import Assists, Json, Numbers

COUNTED_LISTS = {
    "objectives": ("type", "completionCount"),
    "unitKills": ("unitName", "count"),
    "multikills": ("numberOfKills", "count"),
    "weaponKills": ("weaponName", "count"),
}
PLANT, DEFUSE, ORB = "plantBomb", "defuseBomb", "captureUltimateOrb"
OBJECTIVES = {"plants": PLANT, "defuses": DEFUSE, "orbs": ORB}
TOTALS = {
    "kills": "kills",
    "deaths": "deaths",
    "assists": "killAssistsGiven",
    "head_hits": "headshots",
    "damage_dealt": "damageDealt",
    "damage_taken": "damageTaken",
}
NO_AGENT = "UNKNOWN"


def counted(state: Json, name: str) -> dict[str, Any]:
    key, count = COUNTED_LISTS[name]
    found = state.get(name) or {}
    return found if isinstance(found, dict) else {str(x[key]): x[count] for x in found}


def stats(state: Json) -> str:
    out: Json = {k: v for k, v in state.items() if isinstance(v, bool | int | float)}
    lists = {name: counted(state, name) for name in COUNTED_LISTS}
    out |= {name: found for name, found in lists.items() if found}
    items = (state.get("inventory") or {}).get("items")
    if items:
        out["items"] = [item["name"] for item in items]
    return json.dumps(out, separators=(",", ":"))


def has_character(player: Json) -> bool:
    return bool((player.get("character") or {}).get("name"))


def agent(player: Json) -> str | None:
    name = (player.get("character") or {}).get("name")
    return None if not name or name == NO_AGENT else name.replace("/", "").lower()


def team_numbers(state: Json) -> Numbers:
    done = counted(state, "objectives")
    return {column: done.get(name) or 0 for column, name in OBJECTIVES.items()}


def player_numbers(state: Json) -> Numbers:
    return {column: state.get(name) for column, name in TOTALS.items()} | team_numbers(state)


def player_rounds(game: Json) -> dict[int, list[PlayerRound]]:
    played = {
        p["id"]: p["id"]
        for t in game.get("teams") or []
        for p in t.get("players") or []
        if has_character(p)
    }
    return {
        segment["sequenceNumber"]: [
            _player_round(played[p["id"]], p)
            for t in segment.get("teams") or []
            for p in t.get("players") or []
            if p["id"] in played
        ]
        for segment in game.get("segments") or []
        if segment.get("type") == "round"
    }


def assists(players: list[Json]) -> Assists:
    return Counter(
        {
            (p["id"], helper["playerId"]): helper["killAssistsReceived"]
            for p in players
            for helper in p.get("killAssistsReceivedFromPlayer") or []
            if helper["killAssistsReceived"]
        }
    )


def best_of(series_format: str | None) -> int | None:
    digits = (series_format or "").removeprefix("best-of-")
    return int(digits) if digits.isdigit() else None


def _player_round(player: str, state: Json) -> PlayerRound:
    done = counted(state, "objectives")
    numbers = RoundNumbers(
        kills=state["kills"],
        deaths=state["deaths"],
        assists=state["killAssistsGiven"],
        head_hits=state["headshots"],
        damage_dealt=state.get("damageDealt"),
        damage_taken=state.get("damageTaken"),
        orbs=done.get(ORB) or 0,
        has_first_kill=state.get("firstKill"),
        has_planted=PLANT in done,
        has_defused=DEFUSE in done,
        has_survived=state.get("alive"),
    )
    return PlayerRound(player, numbers, counted(state, "weaponKills"))
