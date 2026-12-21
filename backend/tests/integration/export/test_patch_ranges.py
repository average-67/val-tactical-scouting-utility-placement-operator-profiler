# Patch-range windows over a made-up team: the SQL windows equal the planned sets, and the kept
# rule drops nothing the plan did not.

from collections import defaultdict
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from support import build_db
from val_scout.dao import run_cache
from val_scout.export import answer_rows, kept_rows
from val_scout.schemas.team import Filters
from val_scout.services import rows

if TYPE_CHECKING:
    from pathlib import Path

# (event, patch, maps): one team, one map, 2025
SPEC = [("Cup A", "1.0", 2), ("Cup A", "1.1", 2), ("Cup B", "1.2", 3), ("Cup B", "1.3", 2)]


def _league(tmp_path: Path, spec=SPEC, detail: set[str] | None = None):  # noqa: ANN001, ANN202
    game_rows = []
    for event, patch, n in spec:
        game_rows += [
            {"game_id": f"{patch}-{i}", "team_id": "1", "team_name": "T", "map": "lotus"}
            | {"event": event, "patch": patch, "started_at": datetime(2025, 6, 1, tzinfo=UTC)}
            for i in range(n)
        ]
    tables = {"game_team": game_rows}
    if detail is not None:
        tables["games"] = [{"game_id": game} for game in detail]
    return build_db.write(tmp_path / "build.duckdb", tables)


def test_the_windows_hold_the_planned_games(tmp_path: Path) -> None:
    engine = _league(tmp_path)
    try:
        with engine.connect() as c:
            found = defaultdict(set)
            for k in kept_rows.windows(c):
                found[k.window, k.kind].add(k.game)
            plan = rows.range_plan(c)["1"]
    finally:
        engine.dispose()
        run_cache.clear()
    assert plan.served
    for key, s in plan.served.items():
        assert found[key, s.kind] == set(s.games), key
    assert {k for k, _ in found} >= {"all", "2025", "cup-a", "cup-b"}
    assert plan.served["patches-1.2-1.3"].kind == "meta"  # the latest 5 maps
    assert "patches-1.0-1.3" not in plan.served  # all of them: that is `all`


def test_filters_list_patches_ranges_and_the_unserved(tmp_path: Path) -> None:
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
    assert [(p["patch"], p["played"]) for p in body["patches"]] == [
        ("1.0", 2),
        ("1.1", 2),
        ("1.2", 3),
        ("1.3", 2),
    ]
    values = {w["value"]: w for w in body["windows"]}
    assert values["patches-1.2-1.3"]["kind"] == "meta"
    assert body["meta"]["value"] == "patches-1.2-1.3"
    assert [e["value"] for e in body["events"]] == ["cup-b", "cup-a"]
    assert body["unavailable"] == []  # every patch ends a block here
    assert not {u["value"] for u in body["unavailable"]} & set(values)


def test_unserved_ranges_are_stored_in_the_shape_the_api_serves(tmp_path: Path) -> None:
    spec = [("Cup A", "1.0", 1), ("Cup A", "1.1", 1), ("Cup B", "1.2", 2), ("Cup B", "1.3", 2)]
    engine = _league(tmp_path, spec)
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
    body = Filters.model_validate(next(r["payload"] for r in found if not r.get("map")))
    assert body.unavailable
    assert all(u.detail == 0 for u in body.unavailable)


def test_unserved_ranges_count_round_detail_in_their_games(tmp_path: Path) -> None:
    spec = [
        ("Cup A", "1.0", 1),
        ("Cup A", "1.1", 1),
        ("Cup B", "1.2", 2),
        ("Cup B", "1.3", 2),
    ]
    detail = {"1.0-0", "1.1-0", "1.2-0", "1.2-1", "1.3-0", "1.3-1"}
    engine = _league(tmp_path, spec, detail)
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
    body = Filters.model_validate(next(r["payload"] for r in found if not r.get("map")))
    assert [(u.value, u.detail) for u in body.unavailable] == [
        ("patches-1.1-1.3", 5),
        ("patches-1.1-1.2", 3),
    ]


def test_filters_name_the_keys_that_mean_the_same_maps(tmp_path: Path) -> None:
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
    also = {w["value"]: w["also"] for w in body["windows"]}
    assert "patches-1.0-1.3" in also["all"]  # every patch: the maps of all
    assert "2025" in also["all"]
    assert "all" in also["2025"]
    assert {"patches-1.0-1.1", "2025~patches-1.0-1.1", "cup-a~patches-1.0-1.1"} <= set(
        also["cup-a"]
    )
    assert "patches-1.2-1.3" in also["cup-b"]  # the meta window holds the maps of Cup B
    assert "cup-b" in also["patches-1.2-1.3"]
    assert not set(also) & {a for keys in also.values() for a in keys if a not in also}
    assert [(p["patch"], p["seasons"], p["events"]) for p in body["patches"]] == [
        ("1.0", ["2025"], ["cup-a"]),
        ("1.1", ["2025"], ["cup-a"]),
        ("1.2", ["2025"], ["cup-b"]),
        ("1.3", ["2025"], ["cup-b"]),
    ]
