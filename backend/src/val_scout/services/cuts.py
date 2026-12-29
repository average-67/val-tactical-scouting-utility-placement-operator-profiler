# Row-subset queries: the stored rows a request keeps; nothing is counted anew, so no new slice of
# the data is published.

from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.abilities import kind_of
from val_scout.core.agents import ROLE_OF
from val_scout.core.errors import InvalidInput, NotFound
from val_scout.core.evidence import Share
from val_scout.schemas.enums import ErrorCode, Side, Weapon
from val_scout.schemas.maps import UtilityLayer
from val_scout.services.operator.holds import BLOCK_WEAPONS

if TYPE_CHECKING:
    from val_scout.schemas.habits import HabitsOut
    from val_scout.schemas.maps import MapLayer
    from val_scout.schemas.operator import OperatorOut
    from val_scout.schemas.operator_timing import OperatorTimingOut
    from val_scout.schemas.spots import SpotsOut

NOT_STORED = "not_stored"


@dataclass(frozen=True)
class RowCut:
    side: Side | None = None
    agent: str | None = None
    ability: str | None = None
    kind: str | None = None
    role: str | None = None
    player: str | None = None


# the habits of one side: a habit of both sides (pistol, comp) is not on a side, so it goes
def habits(out: HabitsOut, cut: RowCut) -> HabitsOut:
    if cut.side is None:
        return out
    return out.model_copy(
        update={
            "habits": [h for h in out.habits if h.side == cut.side],
            "bonus": None,
            "macro": out.macro if cut.side == Side.attacker else None,
            "money": [m for m in out.money if m.side == cut.side],
        }
    )


def spots(out: SpotsOut, cut: RowCut) -> SpotsOut:
    def wanted(side: Side | None, agent: str, ability: str, players: list[str | None]) -> bool:
        return (
            cut.side in (None, side)
            and cut.agent in (None, agent)
            and cut.ability in (None, ability)
            and (cut.player is None or cut.player in players)
        )

    return out.model_copy(
        update={
            "spots": [
                s for s in out.spots if wanted(s.side, s.agent, s.ability, [*s.players, s.owner])
            ],
            # the ability table is not counted per side: empty with `side`
            "abilities": []
            if cut.side is not None
            else [a for a in out.abilities if wanted(None, a.agent, a.ability, [a.top_player])],
        }
    )


# `abilities` (ability -> agent, from the spots of the same key) serves an agent or role cut
def layer[T: MapLayer](found: T, cut: RowCut, abilities: dict[str, str] | None) -> T:
    if cut == RowCut():
        return found
    at = {n: found.columns.index(n) if n in found.columns else None for n in ("side", "ability")}
    asked = {
        "side": cut.side,
        "ability": cut.ability,
        "agent": cut.agent,
        "kind": cut.kind,
        "role": cut.role,
    }
    for name, value in asked.items():
        if value is not None and at["side" if name == "side" else "ability"] is None:
            raise InvalidInput(ErrorCode.invalid_request, field=name, reason=NOT_STORED)
    for name in ("agent", "role"):
        if getattr(cut, name) is not None and abilities is None:
            raise InvalidInput(ErrorCode.invalid_request, field=name, reason=NOT_STORED)

    def keep(row: list[int]) -> bool:
        side, ability = at["side"], at["ability"]
        used = found.names["ability"][row[ability]] if ability is not None else ""
        return (
            (cut.side is None or (side is not None and found.names["side"][row[side]] == cut.side))
            and cut.ability in (None, used)
            and cut.kind in (None, kind_of(used))
            and (cut.agent is None or (abilities or {}).get(used) == cut.agent)
            and (cut.role is None or ROLE_OF.get((abilities or {}).get(used, "")) == cut.role)
        )

    kept = [i for i, r in enumerate(found.rows) if keep(r)]
    update = {
        "rows": [found.rows[i] for i in kept],
        "u": [found.u[i] for i in kept] if found.u else [],
        "v": [found.v[i] for i in kept] if found.v else [],
    }
    if isinstance(found, UtilityLayer):
        # stacked rounds are counted per side, area and kind only: a cut by agent, role or
        # ability cannot narrow them
        by_cast = (cut.agent, cut.role, cut.ability) != (None, None, None)
        update["cells_any"] = [
            a
            for a in found.cells_any
            if not by_cast and cut.kind is None and cut.side in (None, a.side)
        ]
        update["hits"] = [
            h
            for h in found.hits
            if cut.side in (None, h.side)
            and cut.ability in (None, h.ability)
            and cut.kind in (None, kind_of(h.ability))
            and (cut.agent is None or (abilities or {}).get(h.ability) == cut.agent)
            and (cut.role is None or ROLE_OF.get((abilities or {}).get(h.ability, "")) == cut.role)
        ]
        update["stacked"] = [
            s
            for s in found.stacked
            if not by_cast and cut.side in (None, s.side) and cut.kind in (None, s.kind)
        ]
        # the rounds by time, smoke marks and combos are counted over both sides and all
        # casters: a side, agent, role or ability cut empties them, a kind cut narrows the times
        whole = by_cast or cut.side is not None
        update["by_time"] = (
            [] if whole else [t for t in found.by_time if cut.kind in (None, t.kind)]
        )
        if whole or cut.kind is not None:
            update["smoke_by"] = []
            update["combos"] = []
        # the tested count is defense placeables: no other cut keeps it
        if by_cast or cut.side == Side.attacker or cut.kind not in (None, "placeable"):
            update["stacked_rounds"] = Share(count=0, total=0)
    return found.model_copy(update=update)


# the stances are defense rows; the layers, angles and sight lines are cut by side
def timing(out: OperatorTimingOut, cut: RowCut) -> OperatorTimingOut:
    if cut.side is None:
        return out
    attack = cut.side == Side.attacker
    return out.model_copy(
        update={
            "windows": [] if attack else out.windows,
            "league": [] if attack else out.league,
            "layer": layer(out.layer, RowCut(side=cut.side), None),
            "kills": layer(out.kills, RowCut(side=cut.side), None),
            "angles": [a for a in out.angles if a.side == cut.side],
            "league_sight_lines": [s for s in out.league_sight_lines if s.side == cut.side],
        }
    )


# `agent` or `player` keeps one holder's block; league figures stay, what is not counted per holder
# is left out, null or empty. Marshal and Odin store no block: 422.
def operator(out: OperatorOut, cut: RowCut, weapon: Weapon = Weapon.operator) -> OperatorOut:
    given = [n for n in ("agent", "player") if getattr(cut, n) is not None]
    if not given:
        return out
    if len(given) > 1:
        raise InvalidInput(ErrorCode.invalid_request, field="player", reason="with_agent")
    name = given[0]
    if weapon not in BLOCK_WEAPONS:
        raise InvalidInput(ErrorCode.invalid_request, field=name, reason=NOT_STORED)
    value = getattr(cut, name)
    found = next((r for r in getattr(out, f"by_{name}") if getattr(r, name) == value), None)
    if found is None:
        raise NotFound(ErrorCode.no_games_in_window, **{name: value})
    mine = {k: getattr(found, k) for k in ("hold", "won_with", "won_without", "opening_duels")}
    return out.model_copy(
        update=mine
        | {
            "main_holder": value if name == "player" else None,
            "changes_hands": None,
            "pickups": None,
            "by_buy": {},
            "gun_buys": None,
            "by_map_number": None,
            "by_map": [],
            "weapons": [],
            "tiers": [],
            "holder_agents": [],
            "last_holder": [r for r in out.last_holder if name == "agent" and r.agent == value],
            "by_agent": [found] if name == "agent" else [],
            "by_player": [found] if name == "player" else [],
        }
    )
