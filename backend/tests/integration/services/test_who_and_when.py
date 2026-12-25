import time
from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import ACE, BEE, DOT, OSCAR, TANGO
from val_scout.dao.build_reads import positions
from val_scout.export import answer_rows
from val_scout.schemas.enums import HabitKey, Side
from val_scout.services import habits, history, players, rows

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection

SAT_OUT = "p9"


def _answers(conn: Connection) -> list[object]:
    return [
        players.build(conn, TANGO, "all"),
        players.build(conn, OSCAR, "all"),
        history.build(conn, frozenset(), frozenset()),
        answer_rows.filters(conn, {"tango": [("all", ["lotus"])]}),
    ]


def _loadout(rnd: int, player: str, agent: str) -> dict:
    return {
        "game_id": "g1",
        "round": rnd,
        "player_id": player,
        "team_id": TANGO,
        "agent": agent,
        "side": "attacker",
    }


@pytest.fixture
def far_from_utc(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    if not hasattr(time, "tzset"):
        pytest.skip("time.tzset exists only on POSIX")
    with monkeypatch.context() as patch:
        patch.setenv("TZ", "America/Los_Angeles")
        time.tzset()
        yield
    time.tzset()


# the made-up maps start at midnight UTC: the day before in Los Angeles
@pytest.mark.usefixtures("far_from_utc")
def test_dates_and_series_keys_are_utc_on_any_machine(tmp_path: Path) -> None:
    engine = build_db.write(tmp_path / "build.duckdb")
    with engine.connect() as conn:
        assert history.series_keys(conn)["s1"] == "2025-01-01-oscar-tango"
        found = answer_rows.filters(conn, {"tango": []})[0]["payload"]["windows"]
        assert {w["first"] for w in found if w["value"] == "all"} == {"2025-01-01"}
    engine.dispose()


def test_a_listed_player_who_sat_out_changes_no_answer(league: Connection, tmp_path: Path) -> None:
    data = build_db.tables()
    data["loadouts"] += [_loadout(r, SAT_OUT, "") for r in build_db.ROUNDS]
    data["rosters"].append(
        {"game_id": "g1", "team_id": TANGO, "player_id": SAT_OUT, "player_name": "Zed"}
        | {"participation_status": "inactive"}
    )
    engine = build_db.write(tmp_path / "build.duckdb", data)
    with engine.connect() as conn:
        assert _answers(conn) == _answers(league)
    engine.dispose()


def test_a_round_without_a_winner_counts_in_no_player_figure(
    league: Connection, tmp_path: Path
) -> None:
    data = build_db.tables()
    data["loadouts"].append(_loadout(5, ACE[0], "jett"))
    engine = build_db.write(tmp_path / "build.duckdb", data)
    with engine.connect() as conn:
        assert _answers(conn) == _answers(league)
        found = positions.map_agent_rounds(conn, rows.kept(conn), "lotus", ["all"])
        assert {rnd for _, _, _, rnd, *_ in found} == set(build_db.ROUNDS)
    engine.dispose()


# Ace kills Dot in the same hundredth Dot kills Bee; Ace's ID sorts his kill first
def test_a_kill_at_the_same_time_is_a_trade_in_both_answers(tmp_path: Path) -> None:
    data = build_db.tables()
    data["kills"].append(
        {"game_id": "g1", "round": 2, "t": 30.0, "killer_id": ACE[0], "killer_team": TANGO}
        | {"victim_id": DOT[0], "victim_team": OSCAR}
    )
    engine = build_db.write(tmp_path / "build.duckdb", data)
    with engine.connect() as conn:
        trade = next(
            h.rate
            for h in habits.build(conn, TANGO, "all").habits
            if (h.key, h.side) == (HabitKey.trade, Side.attacker)
        )
        found = players.build(conn, TANGO, "all")
    engine.dispose()
    assert found is not None
    traded = {p.name: sum(t.traded.count for t in p.trades) for p in found.players}
    assert traded[BEE[1]] == 1
    assert sum(traded.values()) == trade.count
