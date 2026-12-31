from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import VetoAction, VetoWho
from val_scout.schemas.veto import MapReadiness, VetoOut, VetoPlanOut, VetoStep
from val_scout.services.live.answers import VETO
from val_scout.services.matches.review import lines_held
from val_scout.services.veto import form
from val_scout.services.veto.form import NAMED, ranked

if TYPE_CHECKING:
    from collections.abc import Collection, Mapping

    from val_scout.schemas.veto import VetoForm
    from val_scout.services.live.answers import Answers
    from val_scout.services.matches.slices import Slice

ORDER = (
    (VetoWho.team, VetoAction.ban),
    (VetoWho.opponent, VetoAction.ban),
    (VetoWho.team, VetoAction.pick),
    (VetoWho.opponent, VetoAction.pick),
    (VetoWho.both, VetoAction.decider),
)


def call(
    who: VetoWho,
    action: VetoAction,
    team: VetoForm,
    opponent: VetoForm,
    gone: Collection[str],
) -> list[str]:
    mine, theirs = (opponent, team) if who == VetoWho.opponent else (team, opponent)
    return ranked(action, mine, theirs, gone)[:NAMED]


def names(
    team: VetoForm, opponent: VetoForm, gone: Collection[str] = (), done: int = 0
) -> list[list[str]]:
    taken = set(gone)
    out: list[list[str]] = []
    for who, action in ORDER[done:]:
        if not (shown := call(who, action, team, opponent, taken)):
            break
        out.append(shown)
        taken.add(shown[0])
    return out


FIELD = {VetoAction.ban: "first_bans", VetoAction.pick: "picks", VetoAction.decider: "decider"}


def _rate(veto: VetoOut | None, action: VetoAction, name: str) -> Share | None:
    if veto is None or not veto.maps:
        return None
    found = next((getattr(m, FIELD[action]) for m in veto.maps if m.map == name), None)
    return found or Share(count=0, total=veto.maps[0].bans.total)


def _record(
    who: VetoWho, action: VetoAction, team: VetoOut | None, opponent: VetoOut | None, name: str
) -> Share | None:
    if who != VetoWho.both:
        return _rate(team if who == VetoWho.team else opponent, action, name)
    found = [r for v in (team, opponent) if (r := _rate(v, action, name))]
    return max(found, key=lambda r: r.count, default=None)


def readiness(held: Mapping[str, Share], pool: Collection[str]) -> list[MapReadiness]:
    found = {name: held.get(name, Share(count=0, total=0)) for name in pool}
    return [
        MapReadiness(map=name, lines_held=share)
        for name, share in sorted(found.items(), key=lambda p: (-p[1].total, p[0]))
    ]


def build(
    answers: Answers, team: Slice, opponent: Slice, gone: tuple[str, ...] = ()
) -> VetoPlanOut:
    store = answers.store
    forms = form.build(store, team.team), form.build(store, opponent.team)
    vetoes = answers.find(VETO, team), answers.find(VETO, opponent)
    pool = sorted(forms[0].maps) if forms[0] else []
    done = min(len({*gone} & {*pool}), len(ORDER) - 1)
    found = names(forms[0], forms[1], gone, done) if forms[0] and forms[1] else []
    return VetoPlanOut(
        team_window=team.window,
        opponent_window=opponent.window,
        pool=pool,
        gone=list(dict.fromkeys(gone)),
        order=[
            VetoStep(
                step=step,
                who=who,
                action=action,
                map=shown[0],
                shown=shown,
                rate=_record(who, action, *vetoes, shown[0]),
            )
            for step, (who, action), shown in zip(
                range(done + 1, len(ORDER) + 1), ORDER[done:], found, strict=False
            )
        ],
        readiness=readiness(lines_held(store, team.team), pool),
    )
