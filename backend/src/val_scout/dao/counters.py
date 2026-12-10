# The map outlines of the app database: each map's counted cells and its labels.

from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.dao.app_schema import labels, outline

if TYPE_CHECKING:
    from sqlalchemy import Engine, RowMapping


class CounterDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def outline(self, map_name: str) -> list[RowMapping]:
        c = outline.c
        query = select(outline).where(c.map == map_name).order_by(c.i, c.j)
        with self.engine.connect() as db:
            return list(db.execute(query).mappings())

    def labels(self, map_name: str) -> list[RowMapping]:
        c = labels.c
        query = select(c.label, c.x, c.y, c.n).where(c.map == map_name).order_by(c.label, c.x, c.y)
        with self.engine.connect() as db:
            return list(db.execute(query).mappings())
