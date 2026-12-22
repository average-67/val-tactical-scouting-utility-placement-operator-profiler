from typing import TYPE_CHECKING, Any

import pytest

from support import build_db, ledger_league
from val_scout.core.evidence import Evidence
from val_scout.core.rules import FLAG_AGENT_TEST
from val_scout.evaluate import flags, spots_team
from val_scout.evaluate.notes import habit_note
from val_scout.schemas.enums import HabitKey, HabitTest
from val_scout.schemas.evaluation import RepeatNote
from val_scout.services import rows
from val_scout.services.spots.build import Place
from val_scout.services.spots.cluster import Base, Cast

if TYPE_CHECKING:
    from pathlib import Path


def _add(data: dict[str, list[dict[str, Any]]], found: dict[str, list[dict[str, Any]]]) -> None:
    for name, new in found.items():
        data.setdefault(name, []).extend(new)


@pytest.mark.parametrize(
    ("low", "evidence"),
    [(0.1, Evidence.repeats), (-1.0, Evidence.history), (None, Evidence.untested)],
)
def test_a_habits_verdict_is_its_measured_interval(low: float | None, evidence: Evidence) -> None:
    note = RepeatNote(
        statistic=HabitTest.correlation,
        teams=3,
        maps=9,
        value=low,
        low=low,
        high=low,
        baseline=None,
    )
    assert habit_note(HabitKey.trade, None, note).evidence is evidence


# event A runs on days 1 to 30, event B on days 5 to 20: B is the newest event, and A's map of
# day 30 is no history for it
def test_the_newest_event_is_forecast_from_maps_before_its_start(tmp_path: Path) -> None:
    data: dict[str, list[dict[str, Any]]] = {}
    for gid, day, event in (("a1", 1, "A"), ("b1", 5, "B"), ("b2", 20, "B"), ("a2", 30, "A")):
        _add(data, ledger_league.game(gid, f"s-{gid}", day, ("T", "O"), event))
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            earlier, later = spots_team.newest_event(conn, rows.units(conn))
    finally:
        engine.dispose()
    assert {g for t, g in earlier if t == "T"} == {"a1"}
    assert {g for t, g in later if t == "T"} == {"b1", "b2"}


def _spot(team: str, game: str) -> tuple[Cast, Base]:
    cast = Cast(
        team, game, 1, 5.0, "p", "attacker", "trapwire", 100.0, 100.0, "cypher", "P", "recon"
    )
    return cast, Base("cypher", game, 1, team, "attacker")


def test_a_later_map_without_a_cast_is_a_miss() -> None:
    mine = [_spot("T", f"g{i}") for i in range(4)]
    league = [_spot("O", "o1")]
    place = Place(
        [c for c, _ in mine + league],
        [*(b for _, b in mine + league), Base("cypher", "g4", 1, "T", "attacker")],
        {},
    )
    split = ({("T", f"g{i}") for i in range(4)}, {("T", "g4")})
    assert spots_team.of_map(place, split) == ({"T": [0, 1, 1, 1]}, {})


def test_a_spot_whose_agent_is_not_played_later_adds_no_baseline() -> None:
    found = [*(_spot("T", f"g{i}") for i in range(4)), _spot("O", "o1")]
    place = Place([c for c, _ in found], [b for _, b in found], {})
    split = ({("T", f"g{i}") for i in range(4)}, {("T", "g4")})
    assert spots_team.of_map(place, split) == ({}, {})


# Chamber holds an Operator in all ten rounds and Jett a second one in three of them: 3/10 is the
# share the page shows, and it is flagged
def test_the_operator_agent_share_is_of_the_rounds_held(tmp_path: Path) -> None:
    data: dict[str, list[dict[str, Any]]] = {"loadouts": []}
    for gid, day, event, teams in (
        ("g1", 1, "A", ("T", "O")),
        ("g2", 10, "B", ("T", "O")),
        ("x2", 10, "B", ("X", "O")),
    ):
        _add(data, ledger_league.game(gid, f"s-{gid}", day, teams, event))
        for agent, held in (("chamber", 10), ("jett", 3)):
            data["loadouts"] += [
                {"game_id": gid, "round": r, "player_id": f"{teams[0]}-{agent}"}
                | {"team_id": teams[0], "agent": agent, "side": "attacker", "sniper": "operator"}
                for r in range(1, held + 1)
            ]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            notes = {n.key: n for n in flags.run(conn, rows.units(conn))}
    finally:
        engine.dispose()
    hit = notes[FLAG_AGENT_TEST].hit
    assert hit is not None
    assert (hit.count, hit.total) == (13, 20)
