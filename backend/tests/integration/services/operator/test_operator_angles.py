# Tango holds the Operator on defense in round 3 of the three kept Lotus maps (s1: g1 and g2, s2:
# g3) and kills from (6000, 0) to (2000, 0) each time; in g1 it also kills once from (6000, 3000)
# and once from off the minimap, and once with a Vandal.

from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import ACE, OSCAR, TANGO
from val_scout.core import minimaps
from val_scout.schemas.enums import Side, Weapon
from val_scout.services import angles, fight_cells
from val_scout.services.operator import timing as operator_timing

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


def _kill(game: str, rnd: int, t: float, at: tuple[float, float], to: tuple[float, float]) -> dict:
    return {"game_id": game, "round": rnd, "t": t, "killer_id": ACE[0], "killer_team": TANGO} | {
        "victim_id": "9",
        "victim_team": OSCAR,
        "weapon": "operator",
        "kx": at[0],
        "ky": at[1],
        "vx": to[0],
        "vy": to[1],
    }


@pytest.fixture(scope="module")
def killed(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    rows = build_db.tables()
    rows["kills"] = [_kill(g, 3, 5.0, (6000.0, 0.0), (2000.0, 0.0)) for g in ("g1", "g2", "g3")]
    rows["kills"] += [
        _kill("g1", 3, 9.0, (6000.0, 3000.0), (2000.0, 0.0)),
        _kill("g1", 4, 9.0, (6000.0, 0.0), (2000.0, 0.0)) | {"weapon": "vandal"},
        _kill("g1", 4, 20.0, (6000.0, 0.0), (900000.0, 0.0)),
    ]
    path: Path = tmp_path_factory.mktemp("angles") / "build.duckdb"
    engine = build_db.write(path, rows)
    with engine.connect() as conn:
        yield conn
    engine.dispose()


def test_a_teams_operator_kills_are_grouped_by_killer_and_victim_cell(killed: Connection) -> None:
    (angle,) = angles.build(killed, TANGO, "all", "lotus")
    assert angle.side == Side.defender
    assert angle.from_cell == minimaps.cell_of("lotus", 6000.0, 0.0, 10)
    assert angle.to_cell == minimaps.cell_of("lotus", 2000.0, 0.0, 10)
    # a 4th Operator kill stands in a cell of its own: it is in the total, not in the list
    assert (angle.kills.count, angle.kills.total, angle.series) == (3, 4, 2)


def test_the_answer_serves_angles_for_the_operator_only(killed: Connection) -> None:
    assert operator_timing.build(killed, TANGO, "all", "lotus").angles
    assert operator_timing.build(killed, TANGO, "all", "lotus", Weapon.outlaw).angles == []
    assert operator_timing.build(killed, OSCAR, "all", "lotus").angles == []


def test_angle_trials_do_not_carry_game_ids() -> None:
    assert angles.Kill._fields == ("at", "event", "series", "angle")
    assert angles.Trial._fields == ("team", "series", "hit", "league_hit", "n")


def test_the_kills_layer_counts_the_cells_the_holder_killed_from(killed: Connection) -> None:
    out = operator_timing.build(killed, TANGO, "all", "lotus")
    grid = out.kills.grid
    counts = {row[0]: row[-1] for row in out.kills.rows}
    # five Operator kills: four from one cell (the victim of one is off the minimap, the killer is
    # not), one from another; the Vandal kill is not drawn
    assert counts == {
        minimaps.cell_of("lotus", 6000.0, 0.0, grid): 4,
        minimaps.cell_of("lotus", 6000.0, 3000.0, grid): 1,
    }
    assert operator_timing.build(killed, TANGO, "all", "lotus", Weapon.odin).kills.rows == []


def test_sight_lines_cone_the_spot_the_holder_killed_from(killed: Connection) -> None:
    fights = fight_cells.build(killed, TANGO, "all", "lotus")
    assert fights
    # the lone Vandal kill makes no cone, but its distance counts
    (line,) = fights.sight_lines
    assert line.weapon == "operator"
    assert line.side == Side.defender
    # four kills from the spot in two series (the one off the minimap is not drawn); the fifth
    # kill, from (6000, 3000), is a spot of its own with too few kills
    assert (line.kills.count, line.kills.total, line.series) == (3, 4, 2)
    assert line.cell == minimaps.cell_of("lotus", 6000.0, 0.0, 20)
    far = {(r.weapon, r.close.count, r.mid.count, r.long.count) for r in fights.ranges}
    # three kills over 40 m, one over 50 m; both ends of the fifth are not on the minimap
    assert far == {("operator", 0, 0, 4), ("vandal", 0, 0, 1)}
    assert [(b.player, b.count) for b in fights.cells[0].by] == [(ACE[1], 5)]
    # the league is the games a team did not play: another team reads Tango's cone there, Tango
    # none of its own, and Oscar none, who was the victim
    assert operator_timing.build(killed, "300", "all", "lotus").league_sight_lines == [line]
    assert operator_timing.build(killed, OSCAR, "all", "lotus").league_sight_lines == []
    assert operator_timing.build(killed, TANGO, "all", "lotus").league_sight_lines == []
