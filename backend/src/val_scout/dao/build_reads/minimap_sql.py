# SQL expression builders that place a position on the catalog minimap; no query runs here.

from typing import TYPE_CHECKING

from sqlalchemy import Double, Integer, String, and_, cast, column, func, values

from val_scout.core.floor import GRID
from val_scout.core.minimaps import MINIMAPS

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, FromClause


# Every position is placed on the catalog minimap of its map.
def frame_table() -> FromClause:
    names = ("xm", "ym", "xs", "ys")
    cols = [column("map", String), *(column(c, Double) for c in names)]
    data = [(k, m.x_mult, m.y_mult, m.x_add, m.y_add) for k, m in sorted(MINIMAPS.items())]
    return values(*cols, name="frames").data(data)


def _uv(x: ColumnElement[float], y: ColumnElement[float], f: FromClause) -> tuple:
    return y * f.c.xm + f.c.xs, x * f.c.ym + f.c.ys


def _index(v: ColumnElement[float]) -> ColumnElement:
    return func.least(func.floor(v * GRID), GRID - 1)


# Rows run down from the top of the image, as its cells are counted.
def cell(x: ColumnElement[float], y: ColumnElement[float], f: FromClause) -> ColumnElement[int]:
    u, v = _uv(x, y, f)
    return cast(_index(v) * GRID + _index(u), Integer)


def inside(x: ColumnElement[float], y: ColumnElement[float], f: FromClause) -> ColumnElement[bool]:
    u, v = _uv(x, y, f)
    return and_(u.between(0, 1), v.between(0, 1))
