# The build tables as the reads see them: the rows of the configured sources only (`grid` unless
# `VAL_SCOUT_SOURCES` says more), so a second source never reaches the export by itself, and the
# games from `VAL_SCOUT_SINCE` on; a table without a start time is read through its game.

from datetime import UTC, date, datetime, time
from typing import TYPE_CHECKING

from sqlalchemy import select, true

from val_scout.core.settings import Settings
from val_scout.dao import build_schema

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Subquery, Table

SCOPE = Settings.from_env()
SOURCES = SCOPE.sources
SINCE = SCOPE.since


def _dated(table: Table, since: date | None) -> ColumnElement[bool]:
    if since is None:
        return true()
    first = datetime.combine(since, time.min, tzinfo=UTC)
    if "started_at" in table.c:
        return table.c.started_at >= first
    for key in ("game_id", "series_id"):
        if key in table.c:
            late = select(build_schema.games.c[key]).where(build_schema.games.c.started_at >= first)
            return table.c[key].in_(late)
    return true()


# Sources that carry round detail (casts, loadouts, positions, kills). Open Access has results only,
# so a feature built from round detail counts these games alone, numerator and denominator.
DETAIL_SOURCES = ("grid",)
# GRID's terms for Open Access (docs/deploy.md, 8.3): nothing is fitted on its rows
FIT_SOURCES = ("grid",)


def only(table: Table, sources: tuple[str, ...] = SOURCES, since: date | None = SINCE) -> Subquery:
    return (
        select(table).where(table.c.source.in_(sources), _dated(table, since)).subquery(table.name)
    )


# A listed player who sat the map out: `inactive` in the roster, no agent in the loadouts.
def _played(table: Table, column: str, sat_out: str) -> Subquery:
    found = only(table)
    return select(found).where(found.c[column].is_distinct_from(sat_out)).subquery(table.name)


def detail(
    table: Table, sources: tuple[str, ...] = SOURCES, since: date | None = SINCE
) -> Subquery:
    return only(table, tuple(s for s in sources if s in DETAIL_SOURCES), since)


abilities = only(build_schema.abilities)
attacker_positions = only(build_schema.attacker_positions)
casts = only(build_schema.casts)
comps = only(build_schema.comps)
damage_events = only(build_schema.damage_events)
defender_positions = only(build_schema.defender_positions)
defuses = only(build_schema.defuses)
game_team = only(build_schema.game_team)
games = only(build_schema.games)
kills = only(build_schema.kills)
loadouts = _played(build_schema.loadouts, "agent", "")
orb_captures = only(build_schema.orb_captures)
plants = only(build_schema.plants)
players = only(build_schema.players)
rosters = _played(build_schema.rosters, "participation_status", "inactive")
round_clock = only(build_schema.round_clock)
round_times = only(build_schema.round_times)
rounds = only(build_schema.rounds)
series_team = only(build_schema.series_team)
side_choices = only(build_schema.side_choices)
sniper_positions = only(build_schema.sniper_positions)
spike_events = only(build_schema.spike_events)
team_round = only(build_schema.team_round)
timeouts = only(build_schema.timeouts)
vetoes = only(build_schema.vetoes)
detail_games = detail(build_schema.games)
detail_team_round = detail(build_schema.team_round)
