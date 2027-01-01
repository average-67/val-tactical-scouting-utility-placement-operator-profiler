from typing import TYPE_CHECKING

import pytest

if TYPE_CHECKING:
    from psycopg import Connection

GAME = """
set session_replication_role = replica;
insert into maps values (1, 'ascent', 'Ascent', 100);
insert into games (id, match_id, game_number, map_id, started_at, source)
  values (1, 1, 1, 1, now(), 'hackathon');
insert into events.spike (game_id, event_number, round_number, happened_at, team_id, action, x, y)
  values (1, 1, 1, 12, 1, 'planted', 0.5, 0.5);
"""
WALK = """insert into events.movement (game_id, player_id, round_number, team_id, xs, ys)
  values (1, %s, 1, 1, %s, %s)"""
KILL = """insert into events.kills (game_id, event_number, round_number, happened_at,
  killer_id, victim_id, killer_team_id, victim_team_id, assister_ids)
  values (1, 1, 1, %s, 9, 2, 2, 1, '{}')"""


@pytest.mark.parametrize(("killed_at", "expected"), [(3, (2, 1)), (20, (3, 1))])
def test_a_plant_counts_the_living_attackers_by_their_last_known_place(
    db: Connection, killed_at: int, expected: tuple[int, int]
) -> None:
    db.execute(GAME)
    for player, x in ((1, 0.5), (2, 0.52), (3, 0.9)):
        db.execute(WALK, (player, [0.1, 0.1, x, None, None, None, None, 0.1], [0.5] * 8))
    db.execute(KILL, (killed_at,))
    found = db.execute("select attackers_alive, attackers_far_away from plant_facts").fetchone()
    assert found == expected
