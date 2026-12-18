# The build tables as the reads see them: the rows of the configured sources only (`grid` unless
# `VAL_SCOUT_SOURCES` says more), so a second source never reaches the export by itself.

from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.core.settings import Settings
from val_scout.dao import build_schema

if TYPE_CHECKING:
    from sqlalchemy import Subquery, Table

SOURCES = Settings.from_env().sources


def only(table: Table, sources: tuple[str, ...] = SOURCES) -> Subquery:
    return select(table).where(table.c.source.in_(sources)).subquery(table.name)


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
loadouts = only(build_schema.loadouts)
orb_captures = only(build_schema.orb_captures)
plants = only(build_schema.plants)
players = only(build_schema.players)
rosters = only(build_schema.rosters)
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
