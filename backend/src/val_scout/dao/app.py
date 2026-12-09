from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import String, cast, column, select, table, text

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Engine, RowMapping


# every table the app database holds, whether the schema knows it or not: what the leak scan reads
class AppDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    # {table: {column: type}} of every table, columns in their order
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

    # each table's rows, JSON columns as text
    def rows(self) -> Iterator[tuple[str, dict[str, str], list[RowMapping]]]:
        with self.engine.connect() as db:
            for name, types in self.types().items():
                query = select(
                    *(
                        cast(column(c), String).label(c) if t == "JSON" else column(c)
                        for c, t in types.items()
                    )
                ).select_from(table(name))
                yield name, types, list(db.execute(query).mappings())
