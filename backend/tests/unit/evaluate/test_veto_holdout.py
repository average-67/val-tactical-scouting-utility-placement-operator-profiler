from datetime import UTC, datetime, timedelta

import pytest

from val_scout.evaluate.veto_holdout import Held, Holdout, Played, replay_records, summarise
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWindow

type Steps = list[tuple[str | None, str, str]]


def _at(day: int) -> datetime:
    return datetime(2025, 1, 1, tzinfo=UTC) + timedelta(days=day)


def _steps(a_ban: str, b_ban: str, a_pick: str, b_pick: str, left: str) -> Steps:
    return [
        ("a", "ban", a_ban),
        ("b", "ban", b_ban),
        ("a", "pick", a_pick),
        ("b", "pick", b_pick),
        (None, "decider", left),
    ]


def _series(day: int, steps: Steps, season: str = "2025") -> Held:
    return Held(f"s{day:02d}", _at(day), season, ("a", "b"), steps)


def _plays(held: list[Held], patch: str = "10.1") -> dict[str, list[Played]]:
    return {t: [Played(h.sid, h.at, patch) for h in held] for t in ("a", "b")}


def _run(held: list[Held], plays: dict[str, list[Played]] | None = None) -> list:
    return Holdout(held, plays or _plays(held)).trials()


def test_a_series_is_forecast_from_earlier_series_only() -> None:
    same = _steps("ascent", "bind", "lotus", "split", "haven")
    other = _steps("fracture", "bind", "lotus", "split", "haven")
    held = [_series(1, same), _series(2, same), _series(3, same), _series(4, other)]
    ban = [t for t in _run(held) if t.step == VetoAction.ban]
    # the series on day 3 sees 2 earlier series that banned ascent first; day 4 is not read yet
    assert [t.app for t in ban if t.sid == "s03"] == [True, True]
    assert [t.app for t in ban if t.sid == "s04"] == [False, True]


def test_a_team_with_one_earlier_series_is_forecast() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    found = _run([_series(1, steps), _series(2, steps)])
    assert [t.app for t in found if t.sid == "s02"] == [True, True, None, None, None]


def test_the_meta_window_needs_five_earlier_maps_and_gives_the_habit_verdict() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    held = [_series(d, steps) for d in range(1, 5)]
    plays = _plays(held)
    first = Holdout(held, plays).trials()
    assert {t.windows[VetoWindow.meta] for t in first} == {None}
    # five maps of the team in the patch before the last series: the meta window opens
    plays["a"] += [Played("s01", _at(1), "10.1")] * 3
    plays["b"] += [Played("s01", _at(1), "10.1")] * 3
    later = [t for t in Holdout(held, plays).trials() if t.sid == "s04"]
    assert {t.verdict for t in later if t.step == VetoAction.ban} == {VetoVerdict.habit}
    assert later[0].windows[VetoWindow.meta] is True


def test_the_meta_window_leaves_out_series_on_an_older_patch() -> None:
    old = _steps("fracture", "bind", "lotus", "split", "haven")
    # the old first ban stays in the pool: it is still picked
    new = _steps("ascent", "bind", "lotus", "fracture", "haven")
    held = [_series(d, old) for d in (1, 2, 3)] + [_series(d, new) for d in (4, 5, 6)]
    plays = {
        t: [Played(h.sid, h.at, "10.1" if h.sid in {"s01", "s02", "s03"} else "10.2") for h in held]
        for t in ("a", "b")
    }
    plays["a"] += [Played("s04", _at(4), "10.2")] * 3
    got = next(t for t in Holdout(held, plays).trials() if t.sid == "s06" and t.who == "team")
    # patch 10.2 holds 5 maps of team a (s04, s05 and 3 more): its meta window is s04 and s05
    assert got.step == VetoAction.ban
    assert got.windows[VetoWindow.meta] is True
    assert got.windows[VetoWindow.all] is False  # 3 old series against 2 new ones


def test_the_season_window_leaves_out_an_earlier_season() -> None:
    old = _steps("fracture", "bind", "lotus", "split", "haven")
    # the old first ban stays in the pool: it is still picked
    new = _steps("ascent", "bind", "lotus", "fracture", "haven")
    held = [_series(1, old, "2024"), _series(2, old, "2024"), _series(3, new), _series(4, new)]
    found = [t for t in _run(held) if t.sid == "s04" and t.step == VetoAction.ban]
    assert found[0].windows[VetoWindow.season] is True  # one earlier series this season
    assert found[0].windows[VetoWindow.all] is False  # two old and one new: fracture leads


def test_the_league_baseline_names_the_most_common_map_and_skips_a_used_one() -> None:
    steps = _steps("ascent", "ascent", "lotus", "split", "haven")
    held = [_series(1, steps), _series(2, steps), _series(3, steps)]
    got = {(t.sid, t.who, t.step): t for t in _run(held)}
    assert got["s03", "team", VetoAction.ban].league is True
    # the league has no other first ban than ascent for the second ban to name
    assert ("s03", "opponent", VetoAction.ban) not in got
    assert got["s03", "team", VetoAction.pick].league is True
    assert got["s03", "opponent", VetoAction.pick].league is True  # lotus used: split


def test_a_step_that_never_happened_is_not_scored() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    no_picks = [s for s in steps if s[1] != "pick"]
    held = [_series(1, steps), _series(2, steps), _series(3, steps), _series(4, no_picks)]
    assert not [t for t in _run(held) if t.sid == "s04" and t.step == VetoAction.pick]


def test_the_summary_counts_hits_per_verdict_and_per_window() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    held = [_series(d, steps) for d in range(1, 8)]
    note = summarise(_run(held), vetoed=7)
    bans = next(n for n in note.by_verdict if n.step == VetoAction.ban and n.verdict == "history")
    assert (bans.hits, bans.steps, bans.series) == (8, 8, 4)  # series 2 to 5, two bans each
    assert bans.league_hits == 8
    # series 6 and 7 follow 5 maps of each team: their meta window is open and their bans a habit
    habit = next(n for n in note.by_verdict if n.step == VetoAction.ban and n.verdict == "habit")
    assert (habit.hits, habit.steps, habit.series) == (4, 4, 2)
    assert note.vetoed_series == 7
    assert note.scored_series == 6
    # series 2 alone had no forecast: published like any other group
    assert [n.series for n in note.by_verdict if n.verdict == "too_few"] == [1, 1]


def test_a_series_starting_with_another_does_not_see_it() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    twin = Held("s99", _at(3), "2025", ("a", "b"), steps)
    held = [_series(1, steps), _series(2, steps), _series(3, steps), twin]
    plays = _plays(held)
    got = {t.sid for t in Holdout(held, plays).trials() if t.app is not None}
    assert got == {"s02", "s03", "s99"}  # s03 is not history of s99


def test_a_verdict_group_of_one_series_is_published() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    note = summarise(_run([_series(d, steps) for d in range(1, 7)]), vetoed=6)
    assert any(n.series == 1 for n in note.by_verdict)


def test_no_interval_is_shown_under_ten_series() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    note = summarise(_run([_series(d, steps) for d in range(1, 12)]), vetoed=11)
    few = next(n for n in note.by_verdict if n.step == VetoAction.ban and n.verdict == "history")
    assert few.series < 10
    assert (few.low, few.high, few.gain) == (None, None, None)


def test_the_meta_window_is_compared_with_all_history_on_the_same_steps() -> None:
    old = _steps("fracture", "bind", "lotus", "split", "haven")
    # the old first ban stays in the pool: it is still picked
    new = _steps("ascent", "bind", "lotus", "fracture", "haven")
    held = [_series(d, old) for d in range(1, 16)] + [_series(d, new) for d in range(16, 41)]
    plays = {
        t: [Played(h.sid, h.at, "10.1" if h.at < _at(16) else "10.2") for h in held]
        for t in ("a", "b")
    }
    note = summarise(Holdout(held, plays).trials(), vetoed=len(held))
    meta = next(n for n in note.by_window if n.step == VetoAction.ban and n.window == "meta")
    every = next(n for n in note.by_window if n.step == VetoAction.ban and n.window == "all")
    # from the 5th new map until the new series outnumber the old ones, only the meta window hits
    assert meta.hits > every.hits
    assert meta.over_all == pytest.approx((meta.hits - every.hits) / meta.steps, abs=1e-3)


def test_the_league_baseline_names_only_maps_of_the_active_pool() -> None:
    out = _steps("fracture", "fracture", "lotus", "split", "haven")
    now = _steps("ascent", "ascent", "lotus", "split", "haven")
    held = [_series(1, out), _series(2, out), _series(3, now), _series(4, now)]
    got = {(t.sid, t.who, t.step): t for t in _run(held)}
    # fracture leads the league's first bans, but the latest series did not have it in rotation
    assert got["s04", "team", VetoAction.ban].league is True


def test_the_plan_names_only_maps_of_the_pool_of_the_latest_series() -> None:
    out = _steps("fracture", "bind", "lotus", "split", "haven")
    now = _steps("ascent", "bind", "lotus", "split", "haven")
    held = [_series(1, out), _series(2, out), _series(3, now), _series(4, out)]
    got = {(t.sid, t.who, t.step): t for t in _run(held)}
    # fracture is the team's usual first ban, but out of the pool at series 3 and 4: not named
    assert got["s04", "team", VetoAction.ban].app is False


def _replay(trials: list) -> list:
    labels = {t.sid: (f"2025-01-{t.sid[1:]}-a-b", "a", "b") for t in trials}
    return replay_records(trials, labels)


def test_the_replay_scores_the_same_steps_as_the_holdout() -> None:
    same = _steps("ascent", "bind", "lotus", "split", "haven")
    other = _steps("fracture", "bind", "lotus", "split", "haven")
    held = [_series(d, same if d % 3 else other) for d in range(1, 9)]
    trials = _run(held)
    records = _replay(trials)
    assert [(r.step, r.played) for r in records] == [(t.seq, list(t.played)) for t in trials]
    assert all((r.shown is None) == (r.verdict == VetoVerdict.too_few) for r in records)


def _full(a_ban: str, b_pick: str, a_second: str) -> Steps:
    first = _steps(a_ban, "bind", "lotus", b_pick, "sunset")
    return [*first[:4], ("a", "ban", a_second), ("b", "ban", "haven"), first[4]]


def test_the_replay_takes_the_real_maps_out_not_the_ones_it_guessed() -> None:
    usual = _full("ascent", "split", "abyss")
    held = [
        _series(1, usual),
        _series(2, usual),
        _series(3, _full("abyss", "ascent", "split")),
        _series(4, _full("split", "ascent", "abyss")),
    ]
    got = {r.step: r.shown for r in _replay(_run(held)) if r.key == "2025-01-04-a-b"}
    # ascent is the wrong call for the first ban, so it is still open for b's pick; split is gone
    assert got == {1: "ascent", 2: "bind", 3: "lotus", 4: "ascent", 5: "sunset"}
    # one earlier series is enough once the real steps are known
    first = [r.shown for r in _replay(_run(held)) if r.key == "2025-01-02-a-b"]
    assert first == ["ascent", "bind", "lotus", "split", "sunset"]


def test_the_decider_is_called_when_the_second_bans_start() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    full = [*steps[:4], ("a", "ban", "abyss"), ("b", "ban", "haven"), (None, "decider", "sunset")]
    got = _replay(_run([_series(1, steps), _series(2, full)]))
    # haven was still open then: the later ban of it is not used
    assert [r.shown for r in got if r.step == 5 and r.key == "2025-01-02-a-b"] == ["haven"]


def test_a_step_never_sees_its_own_series_or_a_later_one() -> None:
    same = _steps("ascent", "bind", "lotus", "split", "haven")
    other = _steps("fracture", "icebox", "abyss", "sunset", "haven")
    held = [_series(d, same) for d in range(1, 5)]
    before = {(r.key, r.step): r.shown for r in _replay(_run(held))}
    changed = [*held[:3], _series(4, other), _series(5, other), _series(6, other)]
    after = {(r.key, r.step): r.shown for r in _replay(_run(changed))}
    # the series on days 1-4 are forecast from earlier days only: later series change nothing, and
    # the changed steps of day 4 are not read by day 4 itself
    assert {k: v for k, v in after.items() if k[0] <= "2025-01-04-a-b"} == before


def test_each_team_is_read_in_its_own_window() -> None:
    steps = _steps("ascent", "bind", "lotus", "split", "haven")
    held = [_series(1, steps), _series(2, steps)]
    plays = _plays(held)
    plays["a"] += [Played("s01", _at(1), "10.1")] * 4  # only team a has five maps on the patch
    got = {t.who: t for t in _run(held, plays) if t.sid == "s02" and t.step == VetoAction.ban}
    assert {w: (t.verdict, t.app) for w, t in got.items()} == {
        "team": (VetoVerdict.habit, True),
        "opponent": (VetoVerdict.history, True),
    }
