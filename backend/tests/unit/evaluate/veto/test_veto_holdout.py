from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from val_scout.evaluate.veto.holdout import Trial, replay_records, summarise, trials
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho
from val_scout.services.veto.form import Book, Vetoed

if TYPE_CHECKING:
    from val_scout.schemas.checks.evaluation import ReplayRecord

START = datetime(2026, 1, 1, tzinfo=UTC)

type Steps = list[tuple[str | None, str, str]]


def _steps(*maps: str) -> Steps:
    turns = [("a", "ban"), ("b", "ban"), ("a", "pick"), ("b", "pick"), ("a", "ban"), ("b", "ban")]
    return [
        *((t, action, m) for (t, action), m in zip(turns, maps, strict=False)),
        (None, "decider", maps[6]),
    ]


USUAL = _steps("ascent", "bind", "lotus", "split", "abyss", "haven", "sunset")
OTHER = _steps("sunset", "haven", "abyss", "bind", "split", "lotus", "ascent")


def _series(day: int, steps: Steps, start: datetime = START) -> Vetoed:
    return Vetoed(day, start + timedelta(days=day), ("a", "b"), steps)


def _run(held: list[Vetoed]) -> list[Trial]:
    return trials(Book(held, []))


def _replay(found: list[Trial]) -> list[ReplayRecord]:
    return replay_records(found, {t.sid: (f"2026-07-{t.sid:02d}-a-b", "a", "b") for t in found})


def test_a_series_is_called_from_earlier_series_only() -> None:
    held = [_series(d, USUAL) for d in range(1, 5)]
    before = {(t.sid, t.seq): (t.before, t.live) for t in _run(held)}
    changed = [*held[:3], _series(4, OTHER), _series(5, OTHER)]
    after = {(t.sid, t.seq): (t.before, t.live) for t in _run(changed)}
    assert {k: v for k, v in after.items() if k[0] < 4} == {
        k: v for k, v in before.items() if k[0] < 4
    }
    assert [after[4, i][0] for i in range(1, 6)] == [before[4, i][0] for i in range(1, 6)]


def test_the_first_series_has_nothing_to_be_called_from() -> None:
    assert {t.sid for t in _run([_series(1, USUAL), _series(2, USUAL)])} == {2}


def test_a_series_starting_with_another_does_not_see_it() -> None:
    twin = Vetoed(99, _series(2, OTHER).at, ("a", "b"), OTHER)
    got = {
        t.sid: t.before for t in _run([_series(1, USUAL), _series(2, USUAL), twin]) if t.seq == 1
    }
    assert got[2] == got[99]


def test_a_repeated_veto_is_called_right() -> None:
    found = [t for t in _run([_series(d, USUAL) for d in range(1, 5)]) if t.sid == 4]
    assert [t.before[0] for t in found[:4]] == ["ascent", "bind", "lotus", "split"]
    assert all(t.verdict == VetoVerdict.habit for t in found)


def test_a_team_without_an_earlier_veto_is_marked() -> None:
    held = [_series(1, USUAL), Vetoed(2, _series(2, USUAL).at, ("a", "c"), [
        (None if t is None else {"b": "c"}.get(t, t), action, m) for t, action, m in USUAL
    ])]  # fmt: skip
    got = {(t.who, t.step): t.verdict for t in _run(held)}
    assert got[VetoWho.team, VetoAction.ban] == VetoVerdict.habit
    assert got[VetoWho.opponent, VetoAction.ban] == VetoVerdict.too_few
    assert got[VetoWho.both, VetoAction.decider] == VetoVerdict.too_few


def test_a_step_that_never_happened_is_not_scored() -> None:
    no_picks = [s for s in USUAL if s[1] != "pick"]
    found = _run([_series(1, USUAL), _series(2, no_picks)])
    assert {t.step for t in found} == {VetoAction.ban, VetoAction.decider}


def test_the_live_names_leave_out_the_real_maps_not_the_ones_we_guessed() -> None:
    held = [_series(d, USUAL) for d in range(1, 4)] + [_series(4, OTHER)]
    found = {t.seq: t for t in _run(held) if t.sid == 4}
    assert "ascent" in {m for i in (2, 3, 4, 5) for m in found[i].live}
    assert not {"sunset", "haven", "abyss", "bind"} & set(found[5].live)


def test_the_decider_is_called_when_the_second_bans_start() -> None:
    found = next(t for t in _run([_series(1, USUAL), _series(2, USUAL)]) if t.seq == 5)
    assert set(found.live) == {"abyss", "haven", "sunset"}


def test_the_league_baseline_names_the_most_common_open_map() -> None:
    held = [_series(d, USUAL) for d in range(1, 4)]
    found = {t.seq: t for t in _run(held) if t.sid == 3}
    assert {found[1].league[0], found[2].league[0]} == {"ascent", "bind"}
    assert (found[3].league_live[0], found[4].league_live[0]) == ("lotus", "split")


def test_every_series_with_an_earlier_one_is_scored() -> None:
    held = [_series(d, USUAL) for d in range(1, 13)]
    note = summarise(_run(held), vetoed=12)
    assert (note.vetoed_series, note.scored_series) == (12, 11)
    ban = note.before[0]
    assert (ban.step, ban.series, ban.steps, ban.hits) == (VetoAction.ban, 11, 22, 22)
    assert ban.hits <= ban.hits_in_two <= ban.hits_in_three <= ban.steps
    assert ban.gain is not None
    assert summarise(_run(held[:5]), vetoed=5).live[0].gain is None


def test_the_live_decider_of_a_best_of_five_has_the_maps_left_open() -> None:
    long: Steps = [
        ("a", "ban", "ascent"),
        ("b", "ban", "bind"),
        ("a", "pick", "lotus"),
        ("b", "pick", "split"),
        ("a", "pick", "abyss"),
        ("b", "pick", "haven"),
        (None, "decider", "sunset"),
    ]
    found = next(t for t in _run([_series(1, long), _series(2, long)]) if t.seq == 5)
    assert set(found.live) == {"abyss", "haven", "sunset"}


def test_a_later_name_counts_only_in_the_wider_counts() -> None:
    at = datetime(2026, 8, 1, tzinfo=UTC)
    names = ["ascent", "bind", "lotus"]
    trial = Trial(
        1, at, VetoWho.team, VetoAction.ban, 1, VetoVerdict.habit, names, names,
        ("lotus",), ["ascent"], ["ascent", "lotus"],
    )  # fmt: skip
    [note] = summarise([trial], vetoed=1).before
    assert (note.hits, note.hits_in_two, note.hits_in_three) == (0, 0, 1)


def test_the_replay_holds_the_live_names_of_every_step() -> None:
    found = _run([_series(d, USUAL) for d in range(1, 5)])
    records = _replay(found)
    assert [(r.step, r.shown, r.played) for r in records] == [
        (t.seq, t.live, list(t.played)) for t in found
    ]
