# Damage per event from the round-cumulative sources the GRID state carries on the attacker.

from typing import Any

ENEMY = "enemyDamage"


def enemy_amounts(items: list[dict] | None, key: str) -> dict[str, int]:
    found: dict[str, int] = {}
    for item in items or []:
        name = (item.get(key) or {}).get("name")
        amount = sum(t["damageAmount"] for t in item.get("damageTypes") or [] if t["type"] == ENEMY)
        if name is not None:
            found[name] = amount
    return found


class DamageReader:
    def __init__(self) -> None:
        self.sources: dict[tuple, dict[str, int]] = {}
        self.parts: dict[tuple, dict[str, int]] = {}
        self.dealt: dict[tuple, int] = {}
        self.undo: dict[str, tuple[tuple, dict[str, int], dict[str, int]]] = {}

    def read(self, e: dict, at: float, game: str, number: int) -> list[dict[str, Any]]:
        actor, victim = e["actor"], e["target"]
        mine = actor["state"].get("round") or {}
        key = (game, number, actor["id"])
        before_sources, before_parts = self.sources.get(key, {}), self.parts.get(key, {})
        # an event lists only the sources it touched: the others keep their last value
        sources = before_sources | enemy_amounts(mine.get("damageDealtSources"), "source")
        parts = before_parts | enemy_amounts(mine.get("damageDealtTargets"), "target")
        if eid := e.get("id"):
            self.undo[eid] = (key, before_sources, before_parts)
        self.sources[key], self.parts[key] = sources, parts
        self.dealt[key] = mine.get("damageDealt", 0)
        hit = [p for p, amount in parts.items() if amount > before_parts.get(p, 0)]
        position = actor["state"].get("game", {}).get("position") or {}
        target = victim["state"].get("game", {}).get("position") or {}
        return [
            {
                "eid": eid,
                "game_id": game,
                "round": number,
                "at": at,
                "attacker_id": actor["id"],
                "attacker_team": actor["state"].get("teamId"),
                "victim_id": victim["id"],
                "victim_team": victim["state"].get("teamId"),
                "damage_source": name,
                "amount": amount - before_sources.get(name, 0),
                "body_part": hit[0] if len(hit) == 1 else None,
                "ax": position.get("x"),
                "ay": position.get("y"),
                "vx": target.get("x"),
                "vy": target.get("y"),
            }
            for name, amount in sources.items()
            if amount > before_sources.get(name, 0)
        ]

    def revert(self, eid: str) -> None:
        if undone := self.undo.pop(eid, None):
            key, sources, parts = undone
            self.sources[key], self.parts[key] = sources, parts
