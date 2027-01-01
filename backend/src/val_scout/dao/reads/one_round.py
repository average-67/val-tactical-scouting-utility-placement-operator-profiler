from typing import TYPE_CHECKING, Any

from sqlalchemy import select

from val_scout.dao import tables as t

if TYPE_CHECKING:
    from sqlalchemy import Table

    from val_scout.dao.store import Store

type Row = dict[str, Any]


def _of(store: Store, table: Table, game: int, number: int, *order: str) -> list[Row]:
    c = table.c
    query = select(table).where(c.game == game, c.round == number)
    return store.dicts(query.order_by(*(c[name] for name in order)))


def stands_of(store: Store, game: int, number: int) -> list[Row]:
    return _of(store, t.stands, game, number, "team", "player")


def kills_of(store: Store, game: int, number: int) -> list[Row]:
    return _of(store, t.kills, game, number, "t", "event_number")


def casts_of(store: Store, game: int, number: int) -> list[Row]:
    return _of(store, t.casts, game, number, "t", "event_number")


def spike_of(store: Store, game: int, number: int) -> list[Row]:
    return _of(store, t.spike, game, number, "t")


def loadouts_of(store: Store, game: int, number: int) -> list[Row]:
    return _of(store, t.loadouts, game, number, "team", "player")


def kills_before(store: Store, game: int, number: int) -> list[Row]:
    c = t.kills.c
    query = select(c.killer, c.killer_team, c.victim, c.victim_team, c.assisters)
    return store.dicts(query.where(c.game == game, c.round < number))
