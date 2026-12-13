from val_scout.export.map_jobs import _cost, _plan


def _groups() -> dict:
    windows = [("2024", ["haven", "lotus"]), ("2025", ["haven"]), ("all", ["haven", "lotus"])]
    return dict.fromkeys(("a", "b", "c", "d"), windows)


def test_one_run_per_map_without_workers() -> None:
    plan = _plan(_groups(), 1)
    assert plan == {("haven", 0): ["2024", "2025", "all"], ("lotus", 0): ["2024", "all"]}


def test_runs_cut_a_map_into_contiguous_windows_that_cover_it_once() -> None:
    groups = _groups()
    plan = _plan(groups, 3)  # cap: 20 team-windows // 6 = 3 teams
    for m, windows in (("haven", ["2024", "2025", "all"]), ("lotus", ["2024", "all"])):
        runs = [w for (name, _), w in plan.items() if name == m]
        assert [w for run in runs for w in run] == windows
    cost = _cost(groups, plan)
    assert sum(cost.values()) == 20
    assert all(cost[job] >= 1 for job in plan)
