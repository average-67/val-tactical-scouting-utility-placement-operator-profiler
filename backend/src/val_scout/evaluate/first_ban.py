# A team's most frequent first ban of an event's earlier series, in the event's later series; the
# baseline is the league's most frequent one in the same event.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.order import ranked
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.dao.build_reads import vetoes as veto_reads
from val_scout.evaluate.bootstrap import share_gain
from val_scout.evaluate.notes import team_note
from val_scout.schemas.enums import HabitTest
from val_scout.services.protect import first_bans

if TYPE_CHECKING:
    from collections.abc import Mapping

    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import RepeatNote


def run(conn: Connection, u: Subquery, games: Mapping[str, set[str]]) -> RepeatNote:
    first = {(sid, team): m for sid, bans in first_bans(conn).items() for team, m in bans}
    by_event: dict[tuple[str, str], list[str]] = defaultdict(list)
    for team, event, _, sid in veto_reads.event_series(conn, u):
        if (sid, team) in first:
            by_event[team, event].append(sid)
    league: dict[str, Counter[str]] = defaultdict(Counter)
    for (team, event), sids in by_event.items():
        league[event].update(first[sid, team] for sid in sids[: len(sids) // 2])
    out: dict[str, tuple[int, int, int, int]] = defaultdict(lambda: (0, 0, 0, 0))
    series: dict[str, set[str]] = defaultdict(set)
    for (team, event), sids in by_event.items():
        cut = len(sids) // 2
        if not cut:
            continue
        top = ranked(Counter(first[sid, team] for sid in sids[:cut]), 1)[0][0]
        league_top = ranked(league[event], 1)[0][0]
        series[team].update(sids)
        for sid in sids[cut:]:
            x, n, base_x, base_n = out[team]
            ban = first[sid, team]
            out[team] = (x + (ban == top), n + 1, base_x + (ban == league_top), base_n + 1)
    series_of = dict(evaluation_reads.game_series(conn, u))
    in_test = {
        team: {g for g in games[team] if series_of.get(g) in sids} for team, sids in series.items()
    }
    return team_note(HabitTest.share_gain, share_gain(out).without_p(), in_test)
