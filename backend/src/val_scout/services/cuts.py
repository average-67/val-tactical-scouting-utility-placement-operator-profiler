# Row-subset queries: the stored rows a request keeps; nothing is counted anew, so no new slice of
# the data is published.

from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.errors import InvalidInput, NotFound
from val_scout.schemas.enums import ErrorCode, Side, Weapon
from val_scout.schemas.scope import ScopeOut
from val_scout.services.operator.holds import BLOCK_WEAPONS

if TYPE_CHECKING:
    from val_scout.schemas.habits import HabitsOut
    from val_scout.schemas.maps import MapLayer
    from val_scout.schemas.operator import OperatorOut
    from val_scout.schemas.operator_timing import OperatorTimingOut
    from val_scout.schemas.site_read import SiteReadOut
    from val_scout.schemas.spots import SpotsOut

NOT_STORED = "not_stored"


@dataclass(frozen=True)
class RowCut:
    side: Side | None = None
    agent: str | None = None
    ability: str | None = None
    player: str | None = None


# the habits of one side: a habit of both sides (pistol, comp) is not on a side, so it goes
def habits(out: HabitsOut, cut: RowCut) -> HabitsOut:
    if cut.side is None:
        return out
    return out.model_copy(update={"habits": [h for h in out.habits if h.side == cut.side]})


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


# `abilities` maps an ability to its agent (from the spots answer of the same key) for an agent cut
def layer[T: MapLayer](found: T, cut: RowCut, abilities: dict[str, str] | None) -> T:
    if cut == RowCut():
        return found
    at = {n: found.columns.index(n) if n in found.columns else None for n in ("side", "ability")}
    asked = {"side": cut.side, "ability": cut.ability, "agent": cut.agent}
    for name, value in asked.items():
        if value is not None and at["side" if name == "side" else "ability"] is None:
            raise InvalidInput(ErrorCode.invalid_request, field=name, reason=NOT_STORED)
    if cut.agent is not None and abilities is None:
        raise InvalidInput(ErrorCode.invalid_request, field="agent", reason=NOT_STORED)

    def keep(row: list[int]) -> bool:
        side, ability = at["side"], at["ability"]
        name = found.names["ability"][row[ability]] if ability is not None else ""
        return (
            (cut.side is None or (side is not None and found.names["side"][row[side]] == cut.side))
            and cut.ability in (None, name)
            and (cut.agent is None or (abilities or {}).get(name) == cut.agent)
        )

    kept = [i for i, r in enumerate(found.rows) if keep(r)]
    return found.model_copy(
        update={
            "rows": [found.rows[i] for i in kept],
            "u": [found.u[i] for i in kept] if found.u else [],
            "v": [found.v[i] for i in kept] if found.v else [],
        }
    )


# the stances are defense rows; the layer is cut by side
def timing(out: OperatorTimingOut, cut: RowCut) -> OperatorTimingOut:
    if cut.side is None:
        return out
    attack = cut.side == Side.attacker
    return out.model_copy(
        update={
            "windows": [] if attack else out.windows,
            "league": [] if attack else out.league,
            "layer": layer(out.layer, RowCut(side=cut.side), None),
        }
    )


# the read is of attackers
def site_read(out: SiteReadOut, cut: RowCut) -> SiteReadOut:
    if cut.side in (None, Side.attacker):
        return out
    return out.model_copy(update={"cells": [], "league": []})


# `agent` or `player` keeps one holder's block of the whole page: hold, by_buy, won_with,
# won_without and the first duels are his; what is not counted per holder (hands changed, pickups,
# the maps, the other weapons) is left out, null or empty. The Marshal and Odin store no block: 422.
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
    # a row whose rounds held the remainder rule hid is not listed
    if found is None or found.held.hidden:
        raise NotFound(ErrorCode.no_games_in_window, **{name: value})
    mine = {
        k: getattr(found, k) for k in ("hold", "by_buy", "won_with", "won_without", "opening_duels")
    }
    return out.model_copy(
        update=mine
        | {
            # the maps behind the answer are the holder's
            "scope": ScopeOut(window="", played=found.maps.x),
            "main_holder": value if name == "player" else None,
            "changes_hands": None,
            "pickups": None,
            "pickups_precise": None,
            "by_map": [],
            "weapons": [],
            "by_agent": [found] if name == "agent" else [],
            "by_player": [found] if name == "player" else [],
        }
    )
