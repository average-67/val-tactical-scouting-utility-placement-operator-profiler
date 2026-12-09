# One-game remainders: a total minus the parts published under it must be 0 or 2+, else the
# subtraction gives one game back. The writer settles each relation (the smallest visible part is
# hidden too) and the leak scan (`export/check.py`) reads the same relations from the stored
# answers. A hidden part counts 0.

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from val_scout.core.evidence import Rate
from val_scout.core.floor import one_game
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.overview import OverviewOut

if TYPE_CHECKING:
    from pydantic import BaseModel

    from val_scout.schemas.habits import HabitsOut

type Json = dict[str, Any]


@dataclass(frozen=True, slots=True)
class Relation:
    name: str
    total: int
    parts: list[Json]  # Rate dicts, as dumped

    @property
    def left(self) -> int:
        return self.total - sum(p["n"] for p in self.parts)


def one_game_left(relation: Relation) -> bool:
    return one_game(relation.left)


def hide(rate: Json) -> None:
    unit = rate.get("unit", "maps")
    rate.clear()
    rate.update(Rate(x=0, n=0, unit=unit, hidden=True).model_dump(mode="json"))


# a rate over one game is that game: any published Rate with n = 1, whatever its unit, is a hidden
# 0 of 0
def no_single_games(value: object) -> object:
    if isinstance(value, dict):
        if {"x", "n", "unit"} <= value.keys() and one_game(value["n"]):
            return Rate(x=0, n=0, unit=value["unit"], hidden=True).model_dump(mode="json")
        return {k: no_single_games(v) for k, v in value.items()}
    if isinstance(value, list):
        return [no_single_games(v) for v in value]
    return value


# the totals and parts inside one answer: the maps and rounds of an overview over its map
# records; the rounds of an Operator answer over its buys, maps and results
def inside(feature: str, body: Json) -> list[Relation]:
    if feature == "overview":
        found = body["maps"]
        return [
            Relation("maps", body["maps_played"], [m["maps"] for m in found]),
            Relation("rounds", body["rounds"], [m["rounds"] for m in found]),
        ]
    if feature == "operator":
        rounds = body["hold"]["attacker"]["n"] + body["hold"]["defender"]["n"]
        return [
            Relation("by_buy", rounds, list(body["by_buy"].values())),
            Relation("by_map", rounds, [m["hold"] for m in body["by_map"]]),
            Relation("won", rounds, [body["won_with"], body["won_without"]]),
        ]
    return []


# a habit's all-maps count over the same habit on each map of the window
def across_maps(whole: Json, by_map: list[Json]) -> list[Relation]:
    out = []
    for habit in whole["habits"]:
        for field in ("rate", "league", "seen"):
            parts = [
                h[field]
                for body in by_map
                for h in body["habits"]
                if (h["key"], h["side"]) == (habit["key"], habit["side"])
            ]
            out.append(
                Relation(f"{habit['key']}/{habit['side']}/{field}", habit[field]["n"], parts)
            )
    return out


# the part to hide: the smallest one still shown, the first on a tie
def _settle(relation: Relation) -> None:
    shown = [p for p in relation.parts if p["n"] > 0]
    if one_game_left(relation) and shown:
        hide(min(shown, key=lambda p: p["n"]))


# one answer as published: every n = 1 hidden, and each relation inside it settled
def published(model: BaseModel) -> object:
    body = no_single_games(model.model_dump(mode="json"))
    feature = {OverviewOut: "overview", OperatorOut: "operator"}.get(type(model), "")
    if isinstance(body, dict):
        for relation in inside(feature, body):
            _settle(relation)
    return body


# the habits of one team in one window as published: `by_map` is keyed by map name, "" for all maps
def published_habits(models: dict[str, HabitsOut]) -> dict[str, Json]:
    dumped = {m: no_single_games(h.model_dump(mode="json")) for m, h in models.items()}
    bodies: dict[str, Json] = {m: d for m, d in dumped.items() if isinstance(d, dict)}
    if "" in bodies:
        for relation in across_maps(bodies[""], [b for m, b in sorted(bodies.items()) if m]):
            _settle(relation)
    return bodies
