from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from val_scout.core.numbers.rating import Result
from val_scout.schemas.enums import VetoAction
from val_scout.services.veto.form import Book, Vetoed, ranked, turns

if TYPE_CHECKING:
    from val_scout.services.veto.history import Steps

POOL = ["abyss", "ascent", "bind", "haven", "lotus", "split", "sunset"]


def day(n: int) -> datetime:
    return datetime(2026, 1, 1, tzinfo=UTC) + timedelta(days=n)


def steps(*maps: str) -> Steps:
    order = [("a", "ban"), ("b", "ban"), ("a", "pick"), ("b", "pick"), ("a", "ban"), ("b", "ban")]
    return [(t, action, m) for (t, action), m in zip(order, maps, strict=False)] + [
        (None, "decider", maps[6])
    ]


def vetoed(n: int, *maps: str) -> Vetoed:
    return Vetoed(n, day(n), ("a", "b"), steps(*maps))


def game(n: int, name: str, margin: float, first: str = "a", second: str = "c") -> Result:
    return Result(n, n, day(n), first, second, margin > 0, 2026, name, margin, fits=True)


USUAL = ("bind", "haven", "lotus", "ascent", "split", "abyss", "sunset")


def test_only_first_bans_and_picks_count_with_the_maps_still_open() -> None:
    found = turns(steps(*USUAL))
    assert [(t.team, t.action, t.map) for t in found] == [
        ("a", "ban", "bind"),
        ("b", "ban", "haven"),
        ("a", "pick", "lotus"),
        ("b", "pick", "ascent"),
    ]
    assert [len(t.open) for t in found] == [7, 6, 5, 4]


def test_the_form_reads_only_what_started_before() -> None:
    later = ("split", "haven", "ascent", "lotus", "bind", "abyss", "sunset")
    early = Book([vetoed(1, *USUAL)], [game(1, "bind", -0.4)])
    book = Book(
        [vetoed(1, *USUAL), vetoed(5, *later)], [game(1, "bind", -0.4), game(5, "bind", 0.9)]
    )
    assert book.forms(["a", "b"], day(5)) == early.forms(["a", "b"])
    assert book.forms(["a"], day(5)) != book.forms(["a"])


def test_the_pool_is_that_of_the_latest_veto_filled_when_it_stopped_early() -> None:
    old = vetoed(1, *USUAL)
    short = Vetoed(2, day(2), ("a", "b"), [("a", "ban", "icebox"), ("b", "ban", "bind")])
    assert Book([old], []).pool() == POOL
    assert set(Book([old, short], []).pool()) >= {"icebox", "bind"}
    assert len(Book([old, short], []).pool()) == 7
    assert Book([old], []).pool(day(1)) == []


def test_a_recent_first_ban_counts_more_than_an_old_one() -> None:
    other = ("split", "haven", "lotus", "ascent", "bind", "abyss", "sunset")
    [form] = Book([vetoed(1, *USUAL), vetoed(2, *other)], []).forms(["a"])
    assert form.series == 2
    assert (form.maps["split"].first_ban, form.maps["bind"].first_ban) == (1.0, 0.5)


def test_the_newest_first_ban_and_pick_are_named_first() -> None:
    other = ("split", "haven", "abyss", "ascent", "bind", "lotus", "sunset")
    mine, theirs = Book([vetoed(1, *USUAL), vetoed(2, *other)], []).forms(["a", "b"])
    assert ranked(VetoAction.ban, mine, theirs, ())[:2] == ["split", "bind"]
    assert ranked(VetoAction.pick, mine, theirs, ())[:2] == ["abyss", "lotus"]
    assert "split" not in ranked(VetoAction.ban, mine, theirs, {"split"})


def test_a_team_without_a_veto_is_called_by_what_all_teams_did() -> None:
    mine, theirs = Book([vetoed(1, *USUAL)], []).forms(["x", "y"])
    assert ranked(VetoAction.ban, mine, theirs, ())[:2] == ["bind", "haven"]


def test_the_decider_is_the_maps_both_teams_played_most() -> None:
    games = [game(i, "lotus", 0.5, "a", "b") for i in range(3)] + [game(9, "bind", 0.5, "a", "b")]
    mine, theirs = Book([vetoed(10, *USUAL)], games).forms(["a", "b"])
    assert (mine.maps["lotus"].played, theirs.maps["bind"].played) == (3, 1)
    assert ranked(VetoAction.decider, mine, theirs, ())[:2] == ["lotus", "bind"]
