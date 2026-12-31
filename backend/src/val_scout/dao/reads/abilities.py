from collections import defaultdict
from typing import TYPE_CHECKING, Any

from sqlalchemy import Integer, cast, func, select

from val_scout.dao import tables as t
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Table

    from val_scout.dao.store import Store

type Pair = tuple[int, str]
type Uses = dict[Pair, dict[tuple[int, str], int]]


def _counted(store: Store, table: Table, amount: ColumnElement[Any]) -> Uses:
    c = table.c
    keys = (c.game, c.team, c.player, c.ability)
    found: Uses = defaultdict(dict)
    for game, team, player, ability, n in store.rows(select(*keys, amount).group_by(*keys)):
        found[game, team][player, ability] = n
    return dict(found)


@kept
def casts_made(store: Store) -> Uses:
    return _counted(store, t.casts, func.count())


@kept
def charges_left(store: Store) -> Uses:
    unused = t.unused_abilities
    return _counted(store, unused, cast(func.sum(unused.c.unused), Integer))
