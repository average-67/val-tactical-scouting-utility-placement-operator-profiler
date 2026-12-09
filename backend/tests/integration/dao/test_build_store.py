from typing import TYPE_CHECKING

import pytest
from sqlalchemy import select

from support import build_db
from val_scout.dao.build_schema import metadata
from val_scout.dao.build_store import write
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path


def test_a_failed_write_keeps_the_previous_build_and_report(tmp_path: Path) -> None:
    path = tmp_path / "build.duckdb"
    engine = build_db.write(path)
    engine.dispose()
    report = tmp_path / "ingest_report.json"
    report.write_text("previous report", encoding="utf-8")
    table = metadata.tables["games"]
    replacement = tuple(
        "replacement" if c.name == "game_id" else "grid" if c.name == "source" else None
        for c in table.columns
    )

    def broken_rows() -> Iterator[tuple[object, ...]]:
        yield replacement
        msg = "synthetic insert failure"
        raise RuntimeError(msg)

    with pytest.raises(RuntimeError, match="synthetic insert failure"):
        write({"games": broken_rows()}, path)

    engine = connect(path, read_only=True)
    try:
        with engine.connect() as conn:
            game_ids = (
                conn.execute(select(table.c.game_id).order_by(table.c.game_id)).scalars().all()
            )
    finally:
        engine.dispose()

    assert game_ids == ["g1", "g2", "g3", "g4"]
    assert report.read_text(encoding="utf-8") == "previous report"
    assert not any(path.suffix == ".tmp" for path in tmp_path.iterdir())
