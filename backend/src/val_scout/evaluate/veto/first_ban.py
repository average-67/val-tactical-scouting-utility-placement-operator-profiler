from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.numbers.order import ranked
from val_scout.dao.reads.evaluation import units
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.notes import team_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import RepeatNote
from val_scout.schemas.enums import HabitTest
from val_scout.services.veto.protect import first_bans

if TYPE_CHECKING:
    from val_scout.dao.store import Store


class FirstBan(Study[RepeatNote]):
    name = "first_ban"

    def run(self, store: Store) -> RepeatNote:
        first = {(sid, team): m for sid, bans in first_bans(store).items() for team, m in bans}
        games: dict[tuple[str, int], set[int]] = defaultdict(set)
        listed: dict[tuple[str, str], dict[int, None]] = defaultdict(dict)
        for u in units(store):
            games[u.team, u.series].add(u.game)
            if (u.series, u.team) in first:
                listed[u.team, u.event][u.series] = None
        by_event = {key: list(found) for key, found in listed.items()}
        league: dict[str, Counter[str]] = defaultdict(Counter)
        for (team, event), sids in by_event.items():
            league[event].update(first[sid, team] for sid in sids[: len(sids) // 2])
        out: dict[str, tuple[int, int, int, int]] = defaultdict(lambda: (0, 0, 0, 0))
        in_test: dict[str, set[int]] = defaultdict(set)
        for (team, event), sids in by_event.items():
            cut = len(sids) // 2
            if not cut:
                continue
            top = ranked(Counter(first[sid, team] for sid in sids[:cut]), 1)[0][0]
            league_top = ranked(league[event], 1)[0][0]
            in_test[team].update(*(games[team, sid] for sid in sids))
            for sid in sids[cut:]:
                x, n, base_x, base_n = out[team]
                ban = first[sid, team]
                out[team] = (x + (ban == top), n + 1, base_x + (ban == league_top), base_n + 1)
        return team_note(HabitTest.share_gain, share_gain(out).without_p(), in_test)
