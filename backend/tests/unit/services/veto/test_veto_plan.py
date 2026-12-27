from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.schemas.enums import Side, SuggestionAction, VetoAction, VetoWho
from val_scout.schemas.review import ReviewLine, ReviewOut, StoredReview
from val_scout.schemas.veto import VetoMap, VetoOut, VetoUsual
from val_scout.services.veto import history
from val_scout.services.veto import plan as veto_plan

if TYPE_CHECKING:
    from val_scout.services.veto.history import Steps

META, SEASON = "patches-11.00-11.00", "2025"


def r(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def vmap(
    name: str, bans: int = 0, picks: int = 0, first: int = 0, *, decider: int = 0, n: int = 6
) -> VetoMap:
    return VetoMap(
        map=name, bans=r(bans, n), picks=r(picks, n), first_bans=r(first, n), decider=r(decider, n)
    )


def answer(maps: list[VetoMap], usual: list[VetoUsual], pool: list[str] | None = None) -> VetoOut:
    return VetoOut(maps=maps, after=[], usual=usual, pool=pool or [])


MINE = answer(
    [vmap("bind", 4, 0, 3), vmap("lotus", 0, 3), vmap("split", decider=2)],
    [
        VetoUsual(action=SuggestionAction.ban, subject="bind", rate=r(3, 6)),
        VetoUsual(action=SuggestionAction.pick, subject="lotus", rate=r(3, 6)),
    ],
)
THEIRS = answer(
    [vmap("haven", 3, 0, 2), vmap("ascent", 0, 2), vmap("split", decider=1)],
    [
        VetoUsual(action=SuggestionAction.ban, subject="haven", rate=r(2, 6)),
        VetoUsual(action=SuggestionAction.pick, subject="ascent", rate=r(2, 6)),
    ],
)


def test_order_follows_the_best_of_three_rules() -> None:
    out = veto_plan.compose(MINE, THEIRS, team_window=META, opponent_window=META)
    steps = [(s.who, s.action, s.map) for s in out.order]
    assert steps == [
        (VetoWho.team, "ban", "bind"),
        (VetoWho.opponent, "ban", "haven"),
        (VetoWho.team, "pick", "lotus"),
        (VetoWho.opponent, "pick", "ascent"),
        (VetoWho.both, "decider", "split"),
    ]
    assert [s.step for s in out.order] == [1, 2, 3, 4, 5]
    assert out.order[0].rate == r(3, 6)
    # one team's own rate: the stored answers carry no series ids to merge the two without
    # counting their series against each other twice
    assert out.order[-1].rate == r(2, 6)


def test_too_few_vetoes_gives_no_step_for_that_team() -> None:
    thin = answer([vmap("bind", 1, 0, 0, n=3)], [])
    out = veto_plan.compose(thin, THEIRS, team_window=META, opponent_window=META)
    assert [(s.who, s.map) for s in out.order if s.who == VetoWho.team] == [
        (VetoWho.team, None),
        (VetoWho.team, None),
    ]
    none = veto_plan.compose(None, THEIRS, team_window=META, opponent_window=META)
    assert not [s for s in none.order if s.who == VetoWho.team]


def test_a_map_used_in_an_earlier_step_is_not_used_again() -> None:
    clash = answer(
        [vmap("bind", 3, 0, 4), vmap("haven", 2, 0, 2), vmap("lotus", 0, 2)],
        [
            VetoUsual(action=SuggestionAction.ban, subject="bind", rate=r(4, 6)),
            VetoUsual(
                action=SuggestionAction.pick,
                subject="lotus",
                rate=r(2, 6),
            ),
        ],
    )
    out = veto_plan.compose(MINE, clash, team_window=META, opponent_window=META)
    taken = [(s.who, s.action, s.map) for s in out.order if s.map]
    assert len(taken) == len({m for _, _, m in taken})  # no map twice
    step = out.order[1]
    assert (step.who, step.action, step.map) == (VetoWho.opponent, "ban", "haven")
    assert step.rate == r(2, 6)  # haven's own rate, not bind's


def test_no_map_left_with_data_is_a_too_few_step() -> None:
    only_bind = answer(
        [vmap("bind", 3, 0, 3)],
        [VetoUsual(action=SuggestionAction.ban, subject="bind", rate=r(3, 6))],
    )
    step = veto_plan.compose(MINE, only_bind, team_window=META, opponent_window=META).order[1]
    assert (step.who, step.map, step.rate) == (VetoWho.opponent, None, None)


def test_a_decider_of_the_same_series_is_not_counted_twice() -> None:
    both = answer(
        [vmap("split", decider=4, n=4)],
        [VetoUsual(action=SuggestionAction.ban, subject="x", rate=r(2, 4))],
    )
    step = veto_plan.compose(both, both, team_window=META, opponent_window=META).order[-1]
    assert step.rate == r(4, 4)  # not 8/8


def test_each_team_is_read_in_its_own_window() -> None:
    out = veto_plan.compose(MINE, THEIRS, team_window=META, opponent_window=SEASON)
    assert (out.team_window, out.opponent_window) == (META, SEASON)


def test_candidates_are_restricted_to_the_active_pool() -> None:
    pool = ["haven", "lotus", "split"]
    out = veto_plan.compose(
        answer(MINE.maps, MINE.usual, pool),
        answer(THEIRS.maps, THEIRS.usual, pool),
        team_window=META,
        opponent_window=META,
    )
    assert [(s.who, s.action, s.map) for s in out.order] == [
        (VetoWho.team, "ban", None),
        (VetoWho.opponent, "ban", "haven"),
        (VetoWho.team, "pick", "lotus"),
        (VetoWho.opponent, "pick", None),
        (VetoWho.both, "decider", "split"),
    ]


def test_the_pool_is_what_both_teams_share_else_the_one_that_has_it() -> None:
    mine = answer(MINE.maps, MINE.usual, ["bind", "haven", "lotus"])
    both = veto_plan.compose(
        mine,
        answer(THEIRS.maps, THEIRS.usual, ["haven", "split"]),
        team_window=META,
        opponent_window=META,
    )
    assert [s.map for s in both.order[:2]] == [None, "haven"]
    alone = veto_plan.compose(mine, THEIRS, team_window=META, opponent_window=META)
    assert [s.map for s in alone.order[:2]] == ["bind", "haven"]
    disjoint = veto_plan.compose(
        mine, answer(THEIRS.maps, THEIRS.usual, ["ascent"]), team_window=META, opponent_window=META
    )
    assert [s.map for s in disjoint.order[:2]] == ["bind", "haven"]  # the team's pool


def test_a_first_ban_after_one_series_is_named() -> None:
    once = answer([vmap("bind", 1, 0, 1, n=3)], [])
    step = veto_plan.compose(once, THEIRS, team_window=META, opponent_window=META).order[0]
    assert (step.map, step.rate) == ("bind", r(1, 3))
    # picks and the decider still need two series
    single = answer([vmap("lotus", 0, 1, 0, decider=1, n=3)], [])
    out = veto_plan.compose(single, single, team_window=META, opponent_window=META)
    assert [s.map for s in out.order] == [None, None, None, None]


def test_a_summary_carries_the_pool_of_the_latest_series() -> None:
    newest: Steps = [("a", "ban", "bind"), ("b", "ban", "haven"), (None, "decider", "split")]
    older: Steps = [("a", "ban", "fracture"), ("b", "ban", "lotus"), (None, "decider", "split")]
    found = history.summarise("a", [newest, older])
    assert found is not None
    assert found.pool == ["bind", "haven", "split"]


def test_a_map_already_gone_is_named_by_no_step() -> None:
    out = veto_plan.compose(
        MINE, THEIRS, team_window=META, opponent_window=META, gone=("bind", "split", "bind")
    )
    assert out.gone == ["bind", "split"]
    named = {s.map for s in out.order}
    assert not named & {"bind", "split"}
    assert [s.step for s in out.order] == [3, 4]  # two maps gone: both first bans are over
    assert [s.map for s in out.order if s.action == VetoAction.decider] == []


def test_a_step_that_is_over_keeps_no_map_from_the_next_one() -> None:
    likes_bind = answer([vmap("bind", 3, 0, 3, n=4)], [])
    before = veto_plan.compose(likes_bind, likes_bind, team_window=META, opponent_window=META)
    assert [s.map for s in before.order[:2]] == ["bind", None]
    after = veto_plan.compose(
        likes_bind, likes_bind, team_window=META, opponent_window=META, gone=("haven",)
    )
    # the first team banned Haven, so Bind is still there for the second
    assert [(s.step, s.who, s.map) for s in after.order[:2]] == [
        (2, VetoWho.opponent, "bind"),
        (3, VetoWho.team, None),
    ]


def _line(map_: str, *, held: bool) -> ReviewLine:
    share = r(1, 2)
    return ReviewLine(
        map=map_, side=Side.attacker, ability="smoke", cell=1, callout=None,
        history=share, held=held, league=share,
    )  # fmt: skip


def test_readiness_counts_held_sheet_lines_per_pool_map() -> None:
    lines = [_line("lotus", held=True), _line("lotus", held=False), _line("bind", held=True)]
    series = ReviewOut(
        key="2025-01-01-a-b", date="2025-01-01", opponent="b",
        held=r(2, 3), league=r(1, 3), lines=lines,
    )  # fmt: skip
    review = StoredReview(series=[series, series])
    out = veto_plan.compose(MINE, THEIRS, team_window=META, opponent_window=META, review=review)
    assert [(m.map, m.lines_held.count, m.lines_held.total) for m in out.readiness] == [
        ("lotus", 2, 4),
        ("bind", 2, 2),
    ]
    pooled = veto_plan.compose(
        answer([], [], ["lotus", "split"]), None, team_window=META, opponent_window=META,
        review=review,
    )  # fmt: skip
    assert [(m.map, m.lines_held.total) for m in pooled.readiness] == [("lotus", 4), ("split", 0)]
    assert veto_plan.compose(MINE, THEIRS, team_window=META, opponent_window=META).readiness == []
