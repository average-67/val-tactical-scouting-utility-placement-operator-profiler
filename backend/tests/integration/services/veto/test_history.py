from typing import TYPE_CHECKING

from support.build_db import OSCAR, TANGO
from val_scout.services.veto import history as veto

if TYPE_CHECKING:
    from sqlalchemy import Connection


def test_veto_counts_the_vetoed_series_with_a_kept_map(league: Connection) -> None:
    out = veto.build(league, TANGO, "all")
    assert out is not None  # s3 has only the dropped Ascent map: two series count
    shares = {m.map: (m.bans.x, m.picks.x, m.first_bans.x, m.bans.n) for m in out.maps}
    assert shares == {
        "bind": (2, 0, 2, 2),
        "lotus": (0, 1, 0, 2),
        "ascent": (0, 1, 0, 2),
        "breeze": (0, 0, 0, 2),
        "split": (0, 0, 0, 2),
    }
    # most banned, then most picked, then most often left as decider, then name
    assert list(shares) == ["bind", "ascent", "lotus", "breeze", "split"]
    assert {m.map: m.decider.x for m in out.maps if m.decider.x} == {"split": 1, "breeze": 1}
    assert set(out.model_dump()) == {
        "maps",
        "after",
        "usual",
        "thin",
        "pool",
        "scope",
    }  # no single series' veto order
    assert out.after == []  # no map was out in 4 series
    # bind was the first ban in both series: one entry; no pick repeats, so no pick entry
    assert [(s.action, s.subject, s.rate.x, s.rate.n) for s in out.usual] == [("ban", "bind", 2, 2)]
    assert not out.thin
    assert veto.build(league, OSCAR, "all") is not None


def test_one_vetoed_series_is_not_a_share(league: Connection) -> None:
    assert veto.build(league, TANGO, "nope") is None


def series(*steps: tuple[str | None, str, str]) -> list[tuple[str | None, str, str]]:
    return list(steps)


BIND_OUT = series((OSCAR, "ban", "bind"), (TANGO, "pick", "lotus"))
HAVEN_OUT = series((OSCAR, "ban", "haven"), (TANGO, "pick", "ascent"))
BIND_THEN_ASCENT = series((OSCAR, "ban", "bind"), (TANGO, "pick", "ascent"))


def test_follows_need_four_series_with_the_map_out() -> None:
    history = [BIND_OUT, BIND_OUT, BIND_OUT, BIND_THEN_ASCENT, HAVEN_OUT, HAVEN_OUT]
    (rule,) = veto.follows(TANGO, history)
    assert (rule.gone, rule.then, rule.rate.x, rule.rate.n) == ("bind", "lotus", 3, 4)
    assert veto.follows(TANGO, history[1:]) == []  # bind out in 3 series only: too few to show
    assert veto.follows(TANGO, [BIND_OUT, HAVEN_OUT] * 2) == []  # each seen in 2 of 2: n under 4


def test_a_follow_no_better_than_the_plain_share_is_dropped() -> None:
    always_lotus = [BIND_OUT, series((OSCAR, "ban", "haven"), (TANGO, "pick", "lotus"))]
    assert veto.follows(TANGO, always_lotus * 2) == []  # lotus is picked every time


def test_follow_compares_pick_rates_over_series_with_a_team_pick() -> None:
    picked = [
        series((OSCAR, "ban", "bind"), (TANGO, "pick", "lotus")),
        series((OSCAR, "ban", "bind"), (TANGO, "pick", "lotus")),
        series((OSCAR, "ban", "bind"), (TANGO, "pick", "ascent")),
        series((OSCAR, "ban", "bind"), (TANGO, "pick", "ascent")),
    ]
    no_pick = series((OSCAR, "ban", "haven"))

    assert veto.follows(TANGO, [*picked, no_pick, no_pick, no_pick, no_pick]) == []


def test_follows_come_in_a_fixed_order() -> None:
    a = series((OSCAR, "ban", "bind"), (TANGO, "pick", "lotus"))
    b = series((OSCAR, "ban", "split"), (TANGO, "pick", "lotus"))
    c = series((OSCAR, "ban", "haven"), (TANGO, "pick", "ascent"))
    rules = veto.follows(TANGO, [a, a, a, a, b, b, b, b, c, c])
    assert [(r.gone, r.then) for r in rules] == [("bind", "lotus"), ("split", "lotus")]
    assert rules == veto.follows(TANGO, [c, b, a, b, a, c, a, b, a, b])


def test_veto_maps_count_only_the_teams_own_steps() -> None:
    mine = series((TANGO, "ban", "bind"), (OSCAR, "ban", "haven"), (TANGO, "pick", "lotus"))
    maps = {m.map: m for m in veto.maps(TANGO, [mine, BIND_OUT])}
    assert set(maps) == {"bind", "lotus"}  # the opponent's ban is not the team's
    assert (maps["bind"].bans.x, maps["bind"].bans.n) == (1, 2)
    assert (maps["bind"].first_bans.x, maps["lotus"].picks.x) == (1, 2)


def test_usual_takes_the_common_first_ban_then_the_common_pick() -> None:
    own = series((TANGO, "ban", "bind"), (TANGO, "pick", "lotus"))
    shown = veto.maps(
        TANGO, [own, own, own, series((TANGO, "ban", "haven"), (TANGO, "pick", "bind"))]
    )
    out = veto.usual(shown)
    assert [(s.action, s.subject, s.rate.x) for s in out] == [
        ("ban", "bind", 3),
        ("pick", "lotus", 3),
    ]
    assert veto.usual(veto.maps(TANGO, [BIND_OUT, HAVEN_OUT])) == []  # nothing repeats twice


def test_usual_ties_go_by_map_name() -> None:
    a = series((TANGO, "ban", "split"), (TANGO, "pick", "lotus"))
    b = series((TANGO, "ban", "bind"), (TANGO, "pick", "haven"))
    out = veto.usual(veto.maps(TANGO, [a, a, b, b]))
    assert [(u.action, u.subject) for u in out] == [("ban", "bind"), ("pick", "haven")]


def test_decider_counts_the_map_left_over() -> None:
    left = series((TANGO, "ban", "bind"), (None, "decider", "haven"))
    maps = {m.map: m for m in veto.maps(TANGO, [left, left, BIND_OUT])}
    assert (maps["haven"].decider.x, maps["haven"].decider.n) == (2, 3)
    assert maps["bind"].decider.x == 0


def test_follows_rank_by_rate_shrunk_towards_the_pick_share() -> None:
    a = series((OSCAR, "ban", "bind"), (TANGO, "pick", "lotus"))
    b = series((OSCAR, "ban", "split"), (TANGO, "pick", "ascent"))
    c = series((OSCAR, "ban", "split"), (TANGO, "pick", "haven"))
    rules = veto.follows(TANGO, [a] * 4 + [b] * 8 + [c])
    # 4/4 raw beats 8/9, but 4/4 is shrunk further towards a rarer pick
    assert [(r.gone, r.then, r.rate.x, r.rate.n) for r in rules] == [
        ("split", "ascent", 8, 9),
        ("bind", "lotus", 4, 4),
    ]
