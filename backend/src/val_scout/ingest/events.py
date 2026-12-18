# Rows of the objective events: ultimate orbs, defuse steps and the spike's pickups and drops.

from typing import Any

DEFUSE_STEPS = {
    "player-completed-beginDefuseBomb": "start",
    "player-completed-stopDefuseBomb": "stop",
    "player-completed-reachDefuseBombCheckpoint": "checkpoint",
    "player-completed-defuseBomb": "finish",
}
SPIKE_ACTIONS = {"player-pickedUp-item": "pickup", "player-dropped-item": "drop"}
ORB = "player-completed-captureUltimateOrb"
SPIKE = "spike"
OBJECTIVE_EVENTS = (ORB, *DEFUSE_STEPS, *SPIKE_ACTIONS)


def player_row(e: dict, at: float, game: str, number: int) -> dict[str, Any]:
    state = e["actor"]["state"]
    position = state.get("game", {}).get("position") or {}
    return {
        "eid": e.get("id"),
        "game_id": game,
        "round": number,
        "at": at,
        "player_id": e["actor"]["id"],
        "team_id": state.get("teamId"),
        "x": position.get("x"),
        "y": position.get("y"),
    }


def objective_row(e: dict, at: float, game: str, number: int) -> tuple[str, dict[str, Any]] | None:
    kind = e["type"]
    row = player_row(e, at, game, number)
    if kind == ORB:
        return "orb_captures", row
    if kind in DEFUSE_STEPS:
        return "defuses", {**row, "step": DEFUSE_STEPS[kind]}
    if kind in SPIKE_ACTIONS and e["target"]["id"] == SPIKE:
        return "spike_events", {**row, "action": SPIKE_ACTIONS[kind]}
    return None
