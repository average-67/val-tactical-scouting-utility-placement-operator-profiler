from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from val_scout.dao.reads.evaluation import units
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.notes import team_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import RepeatNote
from val_scout.schemas.enums import HabitTest
from val_scout.services.veto.protect import first_bans

if TYPE_CHECKING:
    from datetime import datetime

    from val_scout.dao.store import Store


def _most(bans: list[str]) -> str:
    return Counter(reversed(bans)).most_common(1)[0][0]


class FirstBan(Study[RepeatNote]):
    name = "first_ban"

    def run(self, store: Store) -> RepeatNote:
        games: dict[tuple[int, str], set[int]] = defaultdict(set)
        series: dict[int, tuple[datetime, int, str]] = {}
        for u in units(store):
            games[u.series, u.team].add(u.game)
            series.setdefault(u.series, (u.at, u.series, u.event))
        found = first_bans(store)
        mine: dict[tuple[str, str], list[str]] = defaultdict(list)
        league: dict[str, list[str]] = defaultdict(list)
        out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
        in_test: dict[str, set[int]] = defaultdict(set)
        ordered = sorted(series[sid] for sid in found if sid in series)
        for _, together in groupby(ordered, key=lambda s: s[0]):
            started = list(together)
            for _, sid, event in started:
                for team, ban in found[sid]:
                    before = mine[team, event]
                    if before and league[event]:
                        row = out[team]
                        row[0] += ban == _most(before)
                        row[1] += 1
                        row[2] += ban == _most(league[event])
                        row[3] += 1
                        in_test[team] |= games[sid, team]
            for _, sid, event in started:
                for team, ban in found[sid]:
                    mine[team, event].append(ban)
                    league[event].append(ban)
        return team_note(HabitTest.share_gain, share_gain(out).without_p(), in_test)
