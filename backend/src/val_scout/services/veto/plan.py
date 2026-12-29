from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.schemas.enums import VetoAction, VetoWho
from val_scout.schemas.veto import MapReadiness, VetoOut, VetoPlanOut, VetoStep
from val_scout.services.veto.form import NAMED, ranked

if TYPE_CHECKING:
    from collections.abc import Collection

    from val_scout.schemas.review import StoredReview
    from val_scout.schemas.veto import VetoForm

ORDER = (
    (VetoWho.team, VetoAction.ban),
    (VetoWho.opponent, VetoAction.ban),
    (VetoWho.team, VetoAction.pick),
    (VetoWho.opponent, VetoAction.pick),
    (VetoWho.both, VetoAction.decider),
)


# up to three maps for one step, most likely first, once the maps taken before it are known
def call(
    who: VetoWho,
    action: VetoAction,
    team: VetoForm,
    opponent: VetoForm,
    gone: Collection[str],
) -> list[str]:
    mine, theirs = (opponent, team) if who == VetoWho.opponent else (team, opponent)
    return ranked(action, mine, theirs, gone)[:NAMED]


# the names of each step from `done` on, as if the first name of every step before it came true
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


# shortcut: the stored answers carry no series ids, so the two teams' deciders cannot be merged
# without counting their series against each other twice; the team with the most series gives its
# own x/n. Merge by series id when the answers hold them.
def _record(
    who: VetoWho, action: VetoAction, team: VetoOut | None, opponent: VetoOut | None, name: str
) -> Share | None:
    if who != VetoWho.both:
        return _rate(team if who == VetoWho.team else opponent, action, name)
    found = [r for v in (team, opponent) if (r := _rate(v, action, name))]
    return max(found, key=lambda r: r.count, default=None)


# the team's stored sheet lines per map: held and all, for the pool maps (else every reviewed map)
def readiness(review: StoredReview | None, pool: Collection[str] | None) -> list[MapReadiness]:
    held: dict[str, list[int]] = {} if pool is None else {m: [0, 0] for m in pool}
    for series in review.series if review else []:
        for line in series.lines:
            if pool is None or line.map in pool:
                found = held.setdefault(line.map, [0, 0])
                found[0] += line.held
                found[1] += 1
    return [
        MapReadiness(map=m, lines_held=Share(count=x, total=n))
        for m, (x, n) in sorted(held.items(), key=lambda p: (-p[1][1], p[0]))
    ]


# `gone`: the maps taken in the veto so far, in order; their steps are over. The names come from the
# two forms; the stored vetoes of the windows give the counts beside them.
def compose(  # noqa: PLR0913 (two teams with a form, a record and a window each)
    forms: tuple[VetoForm, VetoForm] | None,
    team: VetoOut | None,
    opponent: VetoOut | None,
    *,
    team_window: str,
    opponent_window: str,
    gone: tuple[str, ...] = (),
    review: StoredReview | None = None,
) -> VetoPlanOut:
    pool = forms[0].maps.keys() if forms else None
    done = min(len({*gone} & pool), len(ORDER) - 1) if pool else 0
    found = names(*forms, gone, done) if forms else []
    return VetoPlanOut(
        team_window=team_window,
        opponent_window=opponent_window,
        pool=sorted(pool or ()),
        gone=list(dict.fromkeys(gone)),
        order=[
            VetoStep(
                step=step,
                who=who,
                action=action,
                map=shown[0],
                shown=shown,
                rate=_record(who, action, team, opponent, shown[0]),
            )
            for step, (who, action), shown in zip(
                range(done + 1, len(ORDER) + 1), ORDER[done:], found, strict=False
            )
        ],
        readiness=readiness(review, pool),
    )
