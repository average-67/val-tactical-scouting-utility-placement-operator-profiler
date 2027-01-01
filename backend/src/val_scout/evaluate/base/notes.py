from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Evidence, Share
from val_scout.schemas.checks.evaluation import FeatureNote, HabitNote, RepeatNote
from val_scout.services.live.accuracy import evidence_of

if TYPE_CHECKING:
    from collections.abc import Mapping

    from val_scout.evaluate.base.bootstrap import Found
    from val_scout.schemas.enums import HabitKey, HabitTest, Side


def _share(count: int, total: int) -> Share | None:
    return Share(count=count, total=total) if total else None


def repeat_note(statistic: HabitTest, found: Found, *, teams: int, maps: int = 0) -> RepeatNote:
    x, n, base_x, base_n = found.counts or (0, 0, 0, 0)
    return RepeatNote(
        statistic=statistic,
        maps=maps,
        teams=teams,
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=found.baseline,
        p=found.p,
        hit=_share(x, n),
        league=_share(base_x, base_n),
    )


def team_note(statistic: HabitTest, found: Found, games: Mapping[str, set[int]]) -> RepeatNote:
    maps = set().union(*(games.get(team, ()) for team in found.teams))
    return repeat_note(statistic, found, teams=len(found.teams), maps=len(maps))


def feature_note(note: RepeatNote, key: str, label: str) -> FeatureNote:
    return FeatureNote(**note.model_dump(), key=key, label=label, evidence=Evidence.untested)


def judged(note: FeatureNote) -> FeatureNote:
    evidence = Evidence.untested if note.value is None else evidence_of(note.low)
    return note.model_copy(update={"evidence": evidence})


def habit_note(key: HabitKey, side: Side | None, note: RepeatNote) -> HabitNote:
    return HabitNote(key=key, side=side, evidence=evidence_of(note.low), **note.model_dump())
