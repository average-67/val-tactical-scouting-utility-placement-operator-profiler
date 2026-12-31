from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.map.callouts import near
from val_scout.core.map.floor import cell_at, centre, inside
from val_scout.core.map.minimaps import MINIMAPS
from val_scout.core.numbers.evidence import Share
from val_scout.dao.reads.events import kills
from val_scout.dao.reads.games import seats
from val_scout.dao.reads.rounds import OTHER_SIDE
from val_scout.schemas.enums import FightKind, Side
from val_scout.schemas.map.maps import FightBy, FightCell, FightsLayer
from val_scout.services.fights import sights
from val_scout.services.matches.slices import games_in, lineup

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Slice

TOP_CELLS = 12
TOP_GUN_CELLS = 8
TOP_PLAYERS = 3

type Who = Counter[tuple[int, str]]
type Key = tuple[str, str, str]
type Found = dict[Key, dict[int, Who]]

ABILITY = "ability"


def fights(store: Store, s: Slice) -> Found:
    out: Found = defaultdict(lambda: defaultdict(Counter))
    for g in games_in(store, s):
        agent_of = {x.player: x.agent or "" for x in seats(store).get((g.game, s.team), ())}
        for k in kills(store).get(g.game, ()):
            if k.killer_team == s.team:
                kind, side, who = FightKind.kill, k.killer_side, k.killer
                at = k.killer_u, k.killer_v
            else:
                kind, side, who = FightKind.death, OTHER_SIDE[k.killer_side], k.victim
                at = k.victim_u, k.victim_v
            if k.killer_team == k.victim_team or not inside(*at):
                continue
            for weapon in ("", k.weapon or ABILITY):
                out[side, kind, weapon][cell_at(*at)][who, agent_of.get(who, "")] += 1
    return out


def _by(who: Who, handles: dict[int, str]) -> list[FightBy]:
    mine: dict[str, Counter[str]] = defaultdict(Counter)
    for (player, agent), n in who.items():
        if player in handles:
            mine[handles[player]][agent] += n
    top = sorted(mine.items(), key=lambda kv: (-kv[1].total(), kv[0]))[:TOP_PLAYERS]
    return [
        FightBy(player=p, agent=min(a, key=lambda x: (-a[x], x)), count=a.total()) for p, a in top
    ]


def _places(map_name: str, found: dict[int, Who]) -> dict[str, tuple[int, Who]]:
    out: dict[str, tuple[int, Who]] = {}
    for at, who in sorted(found.items(), key=lambda kv: (-kv[1].total(), kv[0])):
        name = near(map_name, at) or ""
        first, so_far = out.get(name, (at, Counter()))
        out[name] = (first, so_far + who)
    return out


def _cells(
    map_name: str, key: Key, found: dict[int, Who], handles: dict[int, str]
) -> list[FightCell]:
    side, kind, gun = key
    places = _places(map_name, found)
    total = sum(who.total() for _, who in places.values())
    ranked = sorted(places.items(), key=lambda kv: (-kv[1][1].total(), kv[1][0]))
    return [
        FightCell(
            cell=at,
            u=centre(at)[0],
            v=centre(at)[1],
            callout=name or None,
            side=Side(side),
            kind=FightKind(kind),
            weapon=gun or None,
            count=Share(count=who.total(), total=total),
            by=_by(who, handles),
        )
        for name, (at, who) in ranked[: TOP_GUN_CELLS if gun else TOP_CELLS]
    ]


def build(store: Store, s: Slice) -> FightsLayer | None:
    map_name, found, names = s.map or "", fights(store, s), lineup(store, s)
    size = {key: sum(who.total() for who in cells.values()) for key, cells in found.items()}
    mine = sorted(size, key=lambda k: (k[0], k[1], k[2] != "", -size[k], k[2]))
    out = [cell for key in mine for cell in _cells(map_name, key, found[key], names)]
    if not out:
        return None
    shots = sights.fired(store, s)
    guns = sorted(shots, key=lambda g: (-len(shots[g]), g))
    return FightsLayer(
        map=map_name,
        cells=out,
        sight_lines=[x for g in guns for x in sights.lines(names, map_name, g, shots[g])],
        metre=round(MINIMAPS[map_name].x_mult * 100, 5),
        ranges=[x for g in guns for x in sights.ranges(g, shots[g])],
    )
