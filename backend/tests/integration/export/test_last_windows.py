# Last-N windows over a made-up team: the SQL windows hold the planned games, /filters lists them
# and the leak scan finds nothing.

from collections import defaultdict
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from support import build_db
from val_scout.dao import run_cache
from val_scout.export import answer_rows, kept_rows
from val_scout.export.privacy.kept import KeptUnits
from val_scout.export.privacy.relations import nested
from val_scout.services import rows

if TYPE_CHECKING:
    from pathlib import Path


def _league(tmp_path: Path, maps: int = 14, *, same_map: bool = False):  # noqa: ANN202
    # 14 maps over lotus and bind, two per series, one series a day; the listing order is not the
    # time order, so the window must sort by the series date
    game_rows = [
        {
            "game_id": f"g{i:02}",
            "series_id": f"s{i // 2}",
            "game_number": i % 2 + 1,
            "team_id": "1",
            "team_name": "T",
            "map": "lotus" if same_map else ("lotus", "bind")[i % 2],
            "event": "Cup A",
            "patch": "1.0",
            "started_at": datetime(2025, 6, 1, tzinfo=UTC) + timedelta(days=i // 2),
        }
        for i in range(maps)
    ]
    game_rows.reverse()
    return build_db.write(tmp_path / "build.duckdb", {"game_team": game_rows})


def test_the_windows_hold_the_newest_maps_by_series_then_map(tmp_path: Path) -> None:
    engine = _league(tmp_path)
    try:
        with engine.connect() as c:
            found = defaultdict(set)
            for k in kept_rows.windows(c):
                found[k.window, k.kind].add(k.game)
            kept = KeptUnits.of(c)
    finally:
        engine.dispose()
        run_cache.clear()
    assert found["last-5", "last"] == {f"g{i:02}" for i in range(9, 14)}
    assert found["last-10", "last"] == {f"g{i:02}" for i in range(4, 14)}
    assert ("last-20", "last") not in found  # the team has 14 maps
    for parent, kid in nested("t", kept.window_kinds, kept.members):
        assert len(kept.members["t", parent]) - len(kept.members["t", kid]) != 1


def test_filters_list_the_last_windows(tmp_path: Path) -> None:
    engine = _league(tmp_path)
    try:
        with engine.connect() as c:
            groups = defaultdict(lambda: defaultdict(list))
            for k in kept_rows.windows(c):
                groups[k.team][k.window].append(k.map)
            groups = {
                t: sorted((w, sorted(set(m))) for w, m in ws.items()) for t, ws in groups.items()
            }
            found = answer_rows.filters(c, groups)
    finally:
        engine.dispose()
        run_cache.clear()
    body = next(r["payload"] for r in found if not r.get("map"))
    kinds = {w["value"]: w["kind"] for w in body["windows"]}
    assert kinds["last-10"] == "last"
    assert "last-20" not in kinds
    assert not {u["value"] for u in body["unavailable"]} & set(kinds)


def test_a_map_window_that_leaves_one_map_is_not_listed(tmp_path: Path) -> None:
    at = datetime(2025, 6, 1, tzinfo=UTC)
    maps = ("lotus", "bind", "lotus", "lotus", "lotus", "lotus", "bind")
    engine = build_db.write(
        tmp_path / "build.duckdb",
        {
            "game_team": [
                {
                    "game_id": f"g{i}",
                    "series_id": f"s{i}",
                    "game_number": 1,
                    "team_id": "1",
                    "team_name": "T",
                    "map": m,
                    "event": "Cup A",
                    "patch": "1.0",
                    "started_at": at + timedelta(days=i),
                }
                for i, m in enumerate(maps)
            ]
        },
    )
    try:
        with engine.connect() as c:
            grouped = defaultdict(lambda: defaultdict(list))
            for k in kept_rows.windows(c):
                grouped[k.team][k.window].append(k.map)
            groups = {
                t: sorted((w, sorted(set(m))) for w, m in ws.items()) for t, ws in grouped.items()
            }
            found = answer_rows.filters(c, groups)
    finally:
        engine.dispose()
        run_cache.clear()

    body = next(r["payload"] for r in found if r.get("map") == "lotus")
    windows = {w["value"]: w["played"] for w in body["windows"]}
    assert windows["all"] == 5
    assert "last-5" not in windows


def test_a_cut_the_remainder_rule_blocks_is_listed_as_unavailable(tmp_path: Path) -> None:
    # 11 maps of one unit: last-10 would leave one map of all outside it
    engine = _league(tmp_path, maps=11, same_map=True)
    try:
        with engine.connect() as c:
            groups = defaultdict(lambda: defaultdict(list))
            for k in kept_rows.windows(c):
                groups[k.team][k.window].append(k.map)
            groups = {
                t: sorted((w, sorted(set(m))) for w, m in ws.items()) for t, ws in groups.items()
            }
            found = answer_rows.filters(c, groups)
    finally:
        engine.dispose()
        run_cache.clear()
    body = next(r["payload"] for r in found if not r.get("map"))
    assert {"value": "last-10", "played": 10, "kind": "last"} in body["unavailable"]
    assert "last-5" in {w["value"] for w in body["windows"]}


def test_the_league_of_a_last_window_is_read_in_its_season(tmp_path: Path) -> None:
    engine = _league(tmp_path)
    try:
        with engine.connect() as c:
            assert rows.league_window(c, "1", "last-10") == "2025"
            assert rows.league_window(c, "1", "all") == "all"
            assert rows.league_window(c, "2", "last-10") == "last-10"  # no such team
    finally:
        engine.dispose()
        run_cache.clear()
