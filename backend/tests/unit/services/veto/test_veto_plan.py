from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.schemas.enums import Side, VetoAction, VetoWho
from val_scout.schemas.review import ReviewLine, ReviewOut, StoredReview
from val_scout.schemas.veto import MapForm, VetoForm, VetoMap, VetoOut, VetoPlanOut
from val_scout.services.veto import history
from val_scout.services.veto import plan as veto_plan

if TYPE_CHECKING:
    from val_scout.services.veto.history import Steps

META, SEASON = "patches-11.00-11.00", "2025"
POOL = ("abyss", "ascent", "bind", "haven", "lotus", "split", "sunset")


def r(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def vmap(name: str, picks: int = 0, first: int = 0, decider: int = 0, n: int = 6) -> VetoMap:
    return VetoMap(
        map=name, bans=r(first, n), picks=r(picks, n), first_bans=r(first, n), decider=r(decider, n)
    )


def answer(*maps: VetoMap) -> VetoOut:
    return VetoOut(maps=list(maps), after=[], usual=[])


def form(ban: str, pick: str) -> VetoForm:
    return VetoForm(
        series=3,
        maps={
            m: MapForm(
                first_ban=0.7 if m == ban else 0.05,
                last_ban=m == ban,
                pick=0.8 if m == pick else 0.05,
                play=1 / 7,
                margin=0.0,
            )
            for m in POOL
        },
    )


FORMS = form("bind", "lotus"), form("haven", "ascent")
MINE = answer(vmap("bind", first=3), vmap("lotus", picks=3), vmap("abyss", decider=1))
THEIRS = answer(vmap("ascent", picks=2, n=4), vmap("abyss", decider=2, n=4))


def plan(gone: tuple[str, ...] = (), review: StoredReview | None = None) -> VetoPlanOut:
    return veto_plan.compose(
        FORMS, MINE, THEIRS, team_window=META, opponent_window=SEASON, gone=gone, review=review
    )


def test_order_follows_the_best_of_three_rules() -> None:
    out = plan()
    assert [(s.step, s.who, s.action, s.map) for s in out.order[:4]] == [
        (1, VetoWho.team, "ban", "bind"),
        (2, VetoWho.opponent, "ban", "haven"),
        (3, VetoWho.team, "pick", "lotus"),
        (4, VetoWho.opponent, "pick", "ascent"),
    ]
    assert (out.order[4].who, out.order[4].action) == (VetoWho.both, "decider")
    assert (out.team_window, out.opponent_window) == (META, SEASON)


def test_a_step_names_three_maps_and_none_a_step_before_it_named_first() -> None:
    out = plan()
    assert [len(s.shown) for s in out.order] == [3] * 5
    assert all(s.map == s.shown[0] for s in out.order)
    for i, s in enumerate(out.order):
        assert not {e.map for e in out.order[:i]} & set(s.shown)


def test_the_count_beside_a_name_is_what_the_team_did_in_the_window() -> None:
    rates = [s.rate for s in plan().order]
    # haven is called from its form, and the opponent never banned it first in the window
    assert rates[:4] == [r(3, 6), r(0, 4), r(3, 6), r(2, 4)]
    # one team's own rate: the stored answers carry no series ids to merge the two without
    # counting their series against each other twice
    assert plan().order[4].map == "abyss"
    assert rates[4] == r(2, 4)
    bare = veto_plan.compose(FORMS, None, None, team_window=META, opponent_window=META)
    assert [s.map for s in bare.order[:2]] == ["bind", "haven"]
    assert {s.rate for s in bare.order} == {None}


def test_without_a_stored_form_there_is_no_step() -> None:
    out = veto_plan.compose(None, MINE, THEIRS, team_window=META, opponent_window=META)
    assert (out.pool, out.order, out.readiness) == ([], [], [])


def test_the_plan_says_which_maps_its_steps_choose_from() -> None:
    out = plan(gone=("icebox", "bind"))
    assert out.pool == sorted(POOL)
    assert {m for s in out.order for m in s.shown} <= set(out.pool)


def test_a_map_already_gone_is_named_by_no_step() -> None:
    out = plan(gone=("bind", "split", "bind"))
    assert out.gone == ["bind", "split"]
    assert not {m for s in out.order for m in s.shown} & {"bind", "split"}
    assert [s.step for s in out.order] == [3, 4, 5]  # two maps gone: both first bans are over


def test_a_gone_map_out_of_the_pool_ends_no_step() -> None:
    assert plan(gone=("icebox",)).order == plan().order


def test_the_decider_stays_until_no_map_is_open() -> None:
    six = plan(gone=POOL[:6])
    assert [(s.step, s.shown) for s in six.order] == [(5, ["sunset"])]
    assert plan(gone=POOL).order == []


def test_the_call_reads_the_acting_team_first() -> None:
    team, opponent = FORMS
    assert veto_plan.call(VetoWho.team, VetoAction.ban, team, opponent, ())[0] == "bind"
    assert veto_plan.call(VetoWho.opponent, VetoAction.ban, team, opponent, ())[0] == "haven"
    both = veto_plan.call(VetoWho.both, VetoAction.decider, team, opponent, POOL[:4])
    assert sorted(both) == ["lotus", "split", "sunset"]


def test_a_summary_carries_the_pool_of_the_latest_series() -> None:
    newest: Steps = [("a", "ban", "bind"), ("b", "ban", "haven"), (None, "decider", "split")]
    older: Steps = [("a", "ban", "fracture"), ("b", "ban", "lotus"), (None, "decider", "split")]
    found = history.summarise("a", [newest, older])
    assert found is not None
    assert found.pool == ["bind", "haven", "split"]


def _line(map_: str, *, held: bool) -> ReviewLine:
    share = r(1, 2)
    return ReviewLine(
        map=map_, side=Side.attacker, ability="smoke", cell=1, callout=None,
        history=share, held=held, league=share,
    )  # fmt: skip


def test_readiness_counts_held_sheet_lines_per_pool_map() -> None:
    lines = [_line("lotus", held=True), _line("lotus", held=False), _line("fracture", held=True)]
    series = ReviewOut(
        key="2025-01-01-a-b", date="2025-01-01", opponent="b",
        held=r(2, 3), league=r(1, 3), lines=lines,
    )  # fmt: skip
    review = StoredReview(series=[series, series])
    pooled = [
        (m.map, m.lines_held.count, m.lines_held.total) for m in plan(review=review).readiness
    ]
    assert pooled[0] == ("lotus", 2, 4)
    assert {m for m, _, _ in pooled} == set(POOL)  # fracture is out of the pool
    every = veto_plan.compose(
        None, MINE, THEIRS, team_window=META, opponent_window=META, review=review
    )
    assert [m.map for m in every.readiness] == ["lotus", "fracture"]
