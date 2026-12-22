from typing import TYPE_CHECKING

from support import build_db
from val_scout.dao.build_reads import kept as kept_reads
from val_scout.export import answer_rows
from val_scout.schemas.enums import Feature

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def _slice(feature: Feature, m: str) -> dict:
    return answer_rows.row(feature, {"x": 1}, team="tango", window="all", opponent="oscar", map=m)


# g2 and g4 have results only, and the slices are stored for the whole window and Lotus
def test_every_map_met_is_listed_and_detail_counts_what_the_cut_reads(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(kept_reads, "detail_game_ids", lambda _: [("g1",), ("g3",)])
    found = [
        _slice(Feature.operator, ""),
        *(_slice(f, "lotus") for f in answer_rows.SLICE_FEATURES),
    ]
    engine = build_db.write(tmp_path / "build.duckdb")
    with engine.connect() as conn:
        rows = {
            (r["team"], r["window"]): r["payload"] for r in answer_rows.opponent_rows(conn, found)
        }
        assert rows["tango", "all"] == {
            "opponents": [
                {
                    "team": "oscar",
                    "played": 4,
                    "detail": 2,
                    "by_map": [
                        {"map": "ascent", "played": 1, "detail": 0},
                        {"map": "lotus", "played": 3, "detail": 2},
                    ],
                }
            ]
        }
        event = rows["tango", "cup-2025"]["opponents"][0]
        assert (event["played"], event["detail"]) == (4, 0)  # met, though no cut is stored
    engine.dispose()
