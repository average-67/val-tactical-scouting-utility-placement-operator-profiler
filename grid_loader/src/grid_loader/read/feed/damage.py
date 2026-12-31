from typing import TYPE_CHECKING, NamedTuple

if TYPE_CHECKING:
    from grid_loader.read.models import Json

ENEMY = "enemyDamage"

type Amounts = dict[str, int]


class Dealt(NamedTuple):
    sources: Amounts
    parts: Amounts


class Hit(NamedTuple):
    source: str
    amount: int
    body_part: str | None


class DamageMeter:
    def __init__(self) -> None:
        self.dealt: dict[str, Dealt] = {}
        self.before: dict[str, tuple[str, Dealt]] = {}

    def read(self, event_id: str, player: str, in_round: Json) -> list[Hit]:
        before = self.dealt.get(player, Dealt({}, {}))
        now = Dealt(
            before.sources | _enemy_amounts(in_round.get("damageDealtSources"), "source"),
            before.parts | _enemy_amounts(in_round.get("damageDealtTargets"), "target"),
        )
        self.before[event_id] = player, before
        self.dealt[player] = now
        parts = list(_growth(before.parts, now.parts))
        part = parts[0] if len(parts) == 1 else None
        return [
            Hit(source, amount, part)
            for source, amount in _growth(before.sources, now.sources).items()
        ]

    def take_back(self, event_id: str) -> None:
        if found := self.before.pop(event_id, None):
            player, before = found
            self.dealt[player] = before


def _enemy_amounts(items: list[Json] | None, key: str) -> Amounts:
    return {
        item[key]["name"]: sum(
            kind["damageAmount"] for kind in item.get("damageTypes") or [] if kind["type"] == ENEMY
        )
        for item in items or []
        if (item.get(key) or {}).get("name") is not None
    }


def _growth(before: Amounts, now: Amounts) -> Amounts:
    return {
        name: amount - before.get(name, 0)
        for name, amount in now.items()
        if amount > before.get(name, 0)
    }
