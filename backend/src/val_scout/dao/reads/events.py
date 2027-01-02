from array import array
from collections import defaultdict
from sys import intern
from typing import TYPE_CHECKING, Any, NamedTuple

from sqlalchemy import Boolean, Double, Float, Integer, String, cast, func, select
from sqlalchemy.dialects.postgresql import aggregate_order_by

from val_scout.core.agents.abilities import CLASS_OF
from val_scout.core.rules import ROUND_SECONDS
from val_scout.dao import tables as t
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator, Sequence

    from sqlalchemy import ColumnElement, FromClause

    from val_scout.dao.store import Store

type Pair = tuple[int, str]

NAN = float("nan")
STEP_SECONDS = 2
STAND_MARKS = (20, 40, 60)


class Rows[R]:
    __slots__ = ("columns", "make")

    def __init__(self, make: Callable[..., R], columns: Sequence[Sequence[Any]]) -> None:
        self.make = make
        self.columns = columns

    def __iter__(self) -> Iterator[R]:
        return map(self.make, *self.columns, strict=True)

    def __len__(self) -> int:
        return len(self.columns[0])


def _packed(column: ColumnElement[Any], found: list[Any]) -> Sequence[Any]:
    if isinstance(column.type, Float):
        return array("f", found)
    if isinstance(column.type, String):
        return [None if value is None else intern(value) for value in found]
    if None in found:
        return found
    return array("b" if isinstance(column.type, Boolean) else "i", found)


def _listed(column: ColumnElement[Any], order: Sequence[ColumnElement[Any]]) -> ColumnElement[Any]:
    value = func.coalesce(column, NAN) if isinstance(column.type, Double) else column
    return func.array_agg(aggregate_order_by(value, *order))


def grouped[R](
    store: Store,
    table: FromClause,
    make: type[R],
    keys: Sequence[str],
    order: Sequence[str],
    *where: ColumnElement[bool],
) -> dict[Any, Rows[R]]:
    columns = [table.c[name] for name in vars(make)["_fields"]]
    by = [table.c[name] for name in keys]
    lists = [_listed(c, [table.c[name] for name in order]) for c in columns]
    found = {}
    for row in store.rows(select(*by, *lists).where(*where).group_by(*by).order_by(*by)):
        key = row[0] if len(by) == 1 else tuple(row[: len(by)])
        packed = [_packed(c, v) for c, v in zip(columns, row[len(by) :], strict=True)]
        found[key] = Rows(make, packed)
    return found


class Kill(NamedTuple):
    round: int
    t: float
    killer: int
    killer_team: str
    killer_side: str
    victim: int
    victim_team: str
    weapon: str | None
    killer_u: float
    killer_v: float
    victim_u: float
    victim_v: float


@kept
def kills(store: Store) -> dict[int, Rows[Kill]]:
    return grouped(store, t.kills, Kill, ["game"], ["round", "t", "killer", "victim"])


class Cast(NamedTuple):
    round: int
    t: float
    side: str
    player: int
    ability: str
    slot: str
    u: float
    v: float
    view_x: float
    view_y: float
    view_z: float


CAST_ORDER = ["round", "t", "player", "ability", "u", "v"]


@kept
def casts(store: Store, map_name: str) -> dict[Pair, Rows[Cast]]:
    return grouped(store, t.casts, Cast, ["game", "team"], CAST_ORDER, t.casts.c.map == map_name)


class Loadout(NamedTuple):
    round: int
    side: str
    won: bool
    player: int
    agent: str | None
    weapon: str | None
    sidearm: str | None
    used_ultimate: bool


@kept
def loadouts(store: Store) -> dict[Pair, Rows[Loadout]]:
    return grouped(store, t.loadouts, Loadout, ["game", "team"], ["round", "player"])


class Hit(NamedTuple):
    round: int
    attacker: int
    victim: int
    amount: int
    head: int
    hits: int


@kept
def hits(store: Store) -> dict[Pair, Rows[Hit]]:
    c = t.damage.c
    part, keys = c.body_part, (c.game, c.attacker_team, c.round, c.attacker, c.victim)
    found = (
        select(
            *keys,
            cast(func.sum(c.amount), Integer).label("amount"),
            func.count().filter(part == "head").label("head"),
            func.count().filter(part.in_(("head", "body", "leg"))).label("hits"),
        )
        .group_by(*keys)
        .subquery()
    )
    return grouped(store, found, Hit, ["game", "attacker_team"], ["round", "attacker", "victim"])


class UtilityHit(NamedTuple):
    round: int
    side: str
    ability: str
    u: float
    v: float


@kept
def utility_hits(store: Store, map_name: str) -> dict[Pair, Rows[UtilityHit]]:
    c = t.damage.c
    found = (
        select(
            c.game,
            c.attacker_team,
            c.round,
            c.attacker_side.label("side"),
            c.ability,
            c.victim_u.label("u"),
            c.victim_v.label("v"),
        )
        .where(c.map == map_name, c.ability.in_(sorted(CLASS_OF)), c.victim_u.is_not(None))
        .distinct()
        .subquery()
    )
    order = ["round", "ability", "u", "v"]
    return grouped(store, found, UtilityHit, ["game", "attacker_team"], order)


class SpikeAct(NamedTuple):
    round: int
    t: float
    player: int | None
    team: str
    action: str
    u: float
    v: float


@kept
def spike_acts(store: Store) -> dict[int, Rows[SpikeAct]]:
    return grouped(store, t.spike, SpikeAct, ["game"], ["round", "t", "u", "v"])


class Stand(NamedTuple):
    round: int
    side: str
    player: int
    u_20: float
    v_20: float
    u_40: float
    v_40: float
    u_60: float
    v_60: float

    def at(self, second: int) -> tuple[float, float]:
        return getattr(self, f"u_{second}"), getattr(self, f"v_{second}")


@kept
def stands(store: Store) -> dict[Pair, Rows[Stand]]:
    c = t.stands.c
    marks = [
        cast(values[second // STEP_SECONDS + 1], Double).label(f"{axis}_{second}")
        for second in STAND_MARKS
        for axis, values in (("u", c.us), ("v", c.vs))
    ]
    found = select(c.game, c.team, c.round, c.side, c.player, *marks).subquery()
    return grouped(store, found, Stand, ["game", "team"], ["round", "player"])


class Track(NamedTuple):
    round: int
    side: str
    weapon: str
    us: Sequence[float]
    vs: Sequence[float]

    def places(self) -> Iterator[tuple[int, float, float]]:
        for step, (u, v) in enumerate(zip(self.us, self.vs, strict=True)):
            yield step * STEP_SECONDS, u, v


@kept
def tracks(store: Store, *weapons: str) -> dict[Pair, list[Track]]:
    c = t.stands.c
    last = ROUND_SECONDS // STEP_SECONDS + 1
    placed = [func.array_replace(axis[1:last], None, NAN, type_=axis.type) for axis in (c.us, c.vs)]
    query = select(c.game, c.team, c.round, c.side, c.weapon, *placed)
    found: dict[Pair, list[Track]] = defaultdict(list)
    for game, team, number, side, weapon, us, vs in store.rows(
        query.where(c.weapon.in_(weapons)).order_by(c.game, c.team, c.round, c.player)
    ):
        track = Track(number, side, intern(weapon), array("f", us), array("f", vs))
        found[game, team].append(track)
    return dict(found)


class Stay(NamedTuple):
    game: int
    side: str
    player: int
    us: Sequence[float | None]
    vs: Sequence[float | None]

    def places(self) -> Iterator[tuple[int, float, float]]:
        for step, (u, v) in enumerate(zip(self.us, self.vs, strict=True)):
            if u is not None and v is not None:
                yield step * STEP_SECONDS, u, v


def stays(store: Store, games: Sequence[int], team: str, weapon: str | None) -> list[Stay]:
    c = t.stands.c
    last = ROUND_SECONDS // STEP_SECONDS + 1
    query = select(c.game, c.side, c.player, c.us[1:last], c.vs[1:last]).where(
        c.game.in_(games), c.team == team
    )
    if weapon is not None:
        query = query.where(c.weapon == weapon)
    return [Stay(*row) for row in store.rows(query)]
