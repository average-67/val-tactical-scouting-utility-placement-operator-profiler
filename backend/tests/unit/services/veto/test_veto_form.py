from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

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
    return Vetoed(f"s{n}", day(n), ("a", "b"), steps(*maps))


def game(n: int, name: str, margin: float, first: str = "a", second: str = "c") -> dict:
    return {"first": first, "second": second, "started_at": day(n), "map": name, "margin": margin}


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
    short = Vetoed("s2", day(2), ("a", "b"), [("a", "ban", "icebox"), ("b", "ban", "bind")])
    assert Book([old], []).pool() == POOL
    assert set(Book([old, short], []).pool()) >= {"icebox", "bind"}
    assert len(Book([old, short], []).pool()) == 7
    assert Book([old], []).pool(day(1)) == []


def test_a_recent_first_ban_weighs_more_than_an_old_one() -> None:
    other = ("split", "haven", "lotus", "ascent", "bind", "abyss", "sunset")
    [form] = Book([vetoed(1, *USUAL), vetoed(2, *other)], []).forms(["a"])
    assert form.series == 2
    assert form.maps["split"].first_ban > form.maps["bind"].first_ban
    assert [m for m, f in form.maps.items() if f.last_ban] == ["split"]


def test_a_team_bans_the_map_it_loses_on_and_picks_the_one_it_wins_on() -> None:
    # neither team has a veto of its own: the maps it plays decide
    games = [game(i, "bind", -0.5) for i in range(6)] + [game(i, "lotus", 0.5) for i in range(6)]
    book = Book([Vetoed("s1", day(1), ("x", "y"), steps(*USUAL))], games)
    mine, theirs = book.forms(["a", "b"])
    assert (mine.series, theirs.series) == (0, 0)
    assert mine.maps["lotus"].margin > 0 > mine.maps["bind"].margin
    assert ranked(VetoAction.ban, mine, theirs, ())[0] == "bind"
    assert ranked(VetoAction.pick, mine, theirs, ())[0] == "lotus"
    # and the other team bans what they are good at
    assert ranked(VetoAction.ban, theirs, mine, ())[0] == "lotus"
    assert "bind" not in ranked(VetoAction.ban, mine, theirs, {"bind"})


def test_the_margin_is_read_from_the_side_of_the_team() -> None:
    book = Book([vetoed(1, *USUAL)], [game(1, "bind", 0.5), game(1, "lotus", -0.5)])
    a, c = book.forms(["a", "c"])
    assert a.maps["bind"].margin == pytest.approx(-c.maps["bind"].margin)
