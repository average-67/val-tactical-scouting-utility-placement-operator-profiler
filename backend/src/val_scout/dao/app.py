from collections import defaultdict
from typing import TYPE_CHECKING, Any

from sqlalchemy import String, cast, column, func, select, table, text

from val_scout.dao.app_schema import unpack

if TYPE_CHECKING:
    from collections.abc import Iterator, Mapping

    from sqlalchemy import Engine


type Row = Mapping[str, Any]


# every table the app database holds, whether the schema knows it or not: what the leak scan reads
class AppDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def types(self) -> dict[str, dict[str, str]]:
        query = text(
            "SELECT table_name, column_name, data_type FROM information_schema.columns "
            "ORDER BY table_name, ordinal_position"
        )
        out: dict[str, dict[str, str]] = defaultdict(dict)
        with self.engine.connect() as db:
            for name, col, kind in db.execute(query):
                out[name][col] = kind
        return dict(out)

    # share (k, n): the answers of every team whose hash is k modulo n, and the other tables only
    # with k = 0, so the n shares read every row once
    def rows(
        self, share: tuple[int, int] = (0, 1)
    ) -> Iterator[tuple[str, dict[str, str], list[Row]]]:
        k, n = share
        with self.engine.connect() as db:
            for name, types in self.types().items():
                if name != "answers" and k != 0:
                    continue
                query = select(
                    *(
                        cast(column(c), String).label(c) if t == "JSON" else column(c)
                        for c, t in types.items()
                    )
                ).select_from(table(name))
                if name == "answers" and n > 1:
                    query = query.where(func.hash(column("team")) % n == k)
                found: list[Row] = list(db.execute(query).mappings())
                # a packed answer is read as its JSON text
                if packed := [c for c, t in types.items() if t == "BLOB"]:
                    found = [{**r, **{c: unpack(r[c]) for c in packed}} for r in found]
                yield name, types, found
