import pytest

from val_scout.export import map_jobs
from val_scout.export.map_jobs import _cost, _plan


@pytest.fixture(autouse=True)
def six_runs(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(map_jobs, "RUNS", 6)


def _groups() -> dict:
    windows = [("2024", ["haven", "lotus"]), ("2025", ["haven"]), ("all", ["haven", "lotus"])]
    return dict.fromkeys(("a", "b", "c", "d"), windows)


def test_one_run_per_map_without_workers() -> None:
    plan = _plan(_groups(), 1, {})
    assert plan == {("haven", 0): ["2024", "2025", "all"], ("lotus", 0): ["2024", "all"]}


def test_runs_cut_a_map_into_contiguous_windows_that_cover_it_once() -> None:
    groups = _groups()
    plan = _plan(groups, 3, {})  # cap: 20 team-windows // 6 = 3 teams
    for m, windows in (("haven", ["2024", "2025", "all"]), ("lotus", ["2024", "all"])):
        runs = [w for (name, _), w in plan.items() if name == m]
        assert [w for run in runs for w in run] == windows
    cost = _cost(groups, plan, {})
    assert sum(cost.values()) == 20
    assert all(cost[job] >= 1 for job in plan)


# a window of many games weighs more than a window of few: the heavy one gets a run of its own
def test_a_window_of_many_games_is_cut_off_into_its_own_run() -> None:
    groups = _groups()
    games = {(t, "all", m): 10 for t in groups for m in ("haven", "lotus")}
    plan = _plan(groups, 3, games)
    assert plan[("haven", 0)] == ["2024", "2025"]
    assert plan[("haven", 1)] == ["all"]
    assert _cost(groups, plan, games)[("haven", 1)] == 40


# a run holds its windows in memory: with fewer workers it must not grow
def test_a_run_is_as_big_with_two_workers_as_with_six() -> None:
    assert _plan(_groups(), 2, {}) == _plan(_groups(), 6, {})
