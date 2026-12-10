from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Unit, VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.veto import VetoMap, VetoOut, VetoUsual
from val_scout.services import veto_plan


def r(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.series)


def vmap(
    name: str, bans: int = 0, picks: int = 0, first: int = 0, *, decider: int = 0, n: int = 6
) -> VetoMap:
    return VetoMap(
        map=name, bans=r(bans, n), picks=r(picks, n), first_bans=r(first, n), decider=r(decider, n)
    )


def answer(maps: list[VetoMap], usual: list[VetoUsual]) -> VetoOut:
    return VetoOut(maps=maps, after=[], usual=usual, thin=not usual)


MINE = answer(
    [vmap("bind", 4, 0, 3), vmap("lotus", 0, 3), vmap("split", decider=2)],
    [
        VetoUsual(action=VetoAction.ban, map="bind", rate=r(3, 6)),
        VetoUsual(action=VetoAction.pick, map="lotus", rate=r(3, 6)),
    ],
)
THEIRS = answer(
    [vmap("haven", 3, 0, 2), vmap("ascent", 0, 2), vmap("split", decider=1)],
    [
        VetoUsual(action=VetoAction.ban, map="haven", rate=r(2, 6)),
        VetoUsual(action=VetoAction.pick, map="ascent", rate=r(2, 6)),
    ],
)


def test_order_follows_the_best_of_three_rules() -> None:
    out = veto_plan.compose(MINE, THEIRS, meta=True)
    steps = [(s.who, s.action, s.map) for s in out.order]
    assert steps == [
        (VetoWho.team, "ban", "bind"),
        (VetoWho.opponent, "ban", "haven"),
        (VetoWho.team, "pick", "lotus"),
        (VetoWho.opponent, "pick", "ascent"),
        (VetoWho.both, "decider", "split"),
    ]
    assert [s.step for s in out.order] == [1, 2, 3, 4, 5]
    assert (out.order[0].rate.x, out.order[0].rate.n) == (3, 6)
    assert (out.order[-1].rate.x, out.order[-1].rate.n) == (3, 12)  # both teams' deciders
    # only the return of a first ban was tested: picks and the decider stay history
    assert [s.verdict for s in out.order] == [
        VetoVerdict.habit,
        VetoVerdict.habit,
        VetoVerdict.history,
        VetoVerdict.history,
        VetoVerdict.history,
    ]


def test_verdict_is_history_outside_the_meta_window() -> None:
    out = veto_plan.compose(MINE, THEIRS, meta=False)
    assert {s.verdict for s in out.order} == {VetoVerdict.history}


def test_too_few_vetoes_gives_no_step_for_that_team() -> None:
    thin = answer([vmap("bind", 1, 0, 1, n=3)], [])
    out = veto_plan.compose(thin, THEIRS, meta=True)
    assert out.team_verdict == VetoVerdict.too_few
    assert [(s.who, s.verdict) for s in out.order if s.who == VetoWho.team] == []
    assert veto_plan.compose(None, THEIRS, meta=True).team_verdict == VetoVerdict.no_data
