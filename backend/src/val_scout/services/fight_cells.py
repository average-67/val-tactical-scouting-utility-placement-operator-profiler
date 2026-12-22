# Where a team's players killed from and where they died on one map, as the busiest named places
# per side, with who was there. A record of what happened, not a forecast.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID
from val_scout.core.minimaps import MINIMAPS
from val_scout.dao.build_reads import fights as fight_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import FightKind, Side
from val_scout.schemas.maps import FightBy, FightCell, FightsLayer
from val_scout.services import rows, sights

if TYPE_CHECKING:
    from sqlalchemy import Connection

TOP_CELLS = 12  # places kept per side and kind, over every weapon
TOP_GUN_CELLS = 8  # places kept per side, kind and weapon
TOP_PLAYERS = 3  # players named per place

type Who = Counter[tuple[str, str]]  # (player id, agent) -> kills or deaths
# (team, side, kind, weapon) -> cell -> who; weapon "" sums every weapon
type Found = dict[tuple[str, str, str, str], dict[int, Who]]


def _read(conn: Connection, map_name: str, windows: list[str]) -> dict[str, Found]:
    out: dict[str, Found] = {w: defaultdict(lambda: defaultdict(Counter)) for w in windows}
    for team, window, side, kind, at, gun, player, agent, n in fight_reads.fight_cells(
        conn, rows.kept(conn), map_name, windows
    ):
        for weapon in ("", gun):
            out[window][team, side, kind, weapon][at][player, agent or ""] += int(n)
    return out


cells = per_run(ByWindow(_read))


def _by(who: Who, handles: dict[str, str]) -> list[FightBy]:
    mine: dict[str, Counter[str]] = defaultdict(Counter)
    for (player, agent), n in who.items():
        if player in handles:
            mine[handles[player]][agent] += n
    top = sorted(mine.items(), key=lambda kv: (-kv[1].total(), kv[0]))[:TOP_PLAYERS]
    return [
        FightBy(player=p, agent=min(a, key=lambda x: (-a[x], x)), count=a.total()) for p, a in top
    ]


# the cells of one named place together, drawn at the busiest of them
def _places(map_name: str, found: dict[int, Who]) -> dict[str, tuple[int, Who]]:
    out: dict[str, tuple[int, Who]] = {}
    for at, who in sorted(found.items(), key=lambda kv: (-kv[1].total(), kv[0])):
        name = near(map_name, at) or ""
        first, so_far = out.get(name, (at, Counter()))
        out[name] = (first, so_far + who)
    return out


def _cells(
    map_name: str, key: tuple[str, str, str, str], found: dict[int, Who], handles: dict[str, str]
) -> list[FightCell]:
    _, side, kind, gun = key
    places = _places(map_name, found)
    total = sum(who.total() for _, who in places.values())
    ranked = sorted(places.items(), key=lambda kv: (-kv[1][1].total(), kv[1][0]))
    return [
        FightCell(
            cell=at,
            u=(at % GRID + 0.5) / GRID,
            v=(at // GRID + 0.5) / GRID,
            callout=name or None,
            side=Side(side),
            kind=FightKind(kind),
            weapon=gun or None,
            count=Share(count=who.total(), total=total),
            by=_by(who, handles),
        )
        for name, (at, who) in ranked[: TOP_GUN_CELLS if gun else TOP_CELLS]
    ]


def build(conn: Connection, team: str, window: str, map_name: str) -> FightsLayer | None:
    found = cells(conn, map_name, window)
    size = {key: sum(who.total() for who in found[key].values()) for key in found if key[0] == team}
    mine = sorted(size, key=lambda k: (k[1], k[2], k[3] != "", -size[k], k[3]))
    handles = rows.handles(conn)
    out = [cell for key in mine for cell in _cells(map_name, key, found[key], handles)]
    if not out:
        return None
    shots = sights.fire(conn, map_name, window).get((team, window, map_name), {})
    guns = sorted(shots, key=lambda g: (-len(shots[g]), g))
    return FightsLayer(
        map=map_name,
        cells=out,
        sight_lines=[x for g in guns for x in sights.lines(conn, map_name, g, shots[g])],
        metre=round(MINIMAPS[map_name].x_mult * 100, 5),
        ranges=[x for g in guns for x in sights.ranges(g, shots[g])],
    )
