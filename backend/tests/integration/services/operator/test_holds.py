from collections import Counter
from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.enums import BuyKind, Unit, Weapon
from val_scout.services.operator import holds as operator

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection, Engine


def xn(r: Rate) -> tuple[int, int]:
    return r.x, r.n


def test_operator_rounds_per_side_buy_and_map(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    # three kept maps: Bee holds it in round 2 (attack), Ace in round 4 (defense), both lost
    assert (xn(out.hold.attacker), xn(out.hold.defender)) == ((3, 6), (3, 6))
    assert {b: xn(r) for b, r in out.by_buy.items()} == {
        BuyKind.pistol: (0, 3),
        BuyKind.eco: (0, 0),
        BuyKind.half: (0, 3),
        BuyKind.full: (6, 6),
    }
    assert (xn(out.won_with), xn(out.won_without)) == ((0, 6), (6, 6))
    assert [(m.map, xn(m.hold)) for m in out.by_map] == [("lotus", (6, 12))]


def test_operator_agents_count_rounds_and_only_agents_held_on_two_maps(league: Connection) -> None:
    expected = [("jett", 3, 6), ("omen", 2, 6)]
    out = operator.build(league, TANGO, "all")
    assert out is not None
    assert [(a.agent, a.held.x, a.held.n) for a in out.by_agent] == expected
    assert all(a.held.unit == Unit.rounds for a in out.by_agent)

    lotus = operator.build(league, TANGO, "all", "lotus")
    assert lotus is not None
    assert [(a.agent, a.held.x, a.held.n) for a in lotus.by_agent] == expected
    assert all(a.held.unit == Unit.rounds for a in lotus.by_agent)


def test_operator_holders_and_first_duels(league: Connection) -> None:
    out = operator.build(league, TANGO, "cup-2025")
    assert out is not None
    assert out.main_holder == "Ace"  # 3 rounds each: ties by handle
    assert xn(out.changes_hands) == (3, 3)  # two holders on every kept map
    assert xn(out.opening_duels) == (0, 3)  # Dot kills the holder Bee first in round 2
    assert xn(out.league_opening_duels) == (0, 0)  # Oscar never holds it


def _rates(*rows: tuple[int, str, int, int]) -> operator.AgentRates:
    return operator.AgentRates([(build_db._day(day), a, x, n) for day, a, x, n in rows])  # noqa: SLF001


# the likely holder is the player on the agent that holds the weapon most league-wide, not the
# player with the most rounds; the agent is the one of the player's latest map: Bee played Omen in
# two maps and Sova in the last
def test_the_holder_is_the_player_on_the_agent_that_holds_it_most(
    league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    sova = _rates((1, "sova", 9, 10), (1, "omen", 0, 10), (1, "jett", 1, 10))
    monkeypatch.setattr(operator, "agent_rates", lambda _conn, _weapon: sova)
    out = operator.build(league, TANGO, "cup-2025")
    assert out is not None
    assert out.main_holder == "Bee"  # Ace holds as often, so the old rule named Ace
    assert (out.holder_evidence, out.holder_test) == (Evidence.history, "operator_holder_agent")
    omen = _rates((1, "sova", 0, 10), (1, "omen", 9, 10), (1, "jett", 1, 10))
    monkeypatch.setattr(operator, "agent_rates", lambda _conn, _weapon: omen)
    named = operator.build(league, TANGO, "cup-2025")
    assert named is not None
    assert named.main_holder == "Ace"  # Omen was Bee's main agent but not his latest


# league rates read only games before the window's end: the last map of the window is day 10
def test_league_agent_rates_stop_before_the_end_of_the_window(
    league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    walked = _rates((1, "sova", 0, 10), (1, "jett", 5, 10), (15, "sova", 10, 10))
    monkeypatch.setattr(operator, "agent_rates", lambda _conn, _weapon: walked)
    out = operator.build(league, TANGO, "cup-2025")
    assert out is not None
    assert out.main_holder == "Ace"  # the day-15 Sova rounds came after the window


# the Odin keeps the most-rounds rule: the agent rule was a tie there
def test_the_odin_keeps_the_most_rounds_holder(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine = _with_weapon(tmp_path, "odin")
    jett = _rates((1, "jett", 9, 10))
    monkeypatch.setattr(operator, "agent_rates", lambda _conn, _weapon: jett)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all", None, Weapon.odin)
    finally:
        engine.dispose()
    assert out is not None
    assert out.main_holder == "Bee"  # the only one to hold it; the Jett rate is not read
    assert (out.holder_evidence, out.holder_test) == (Evidence.history, None)


def test_league_agent_rates_count_held_rounds_over_agent_rounds(league: Connection) -> None:
    rates = operator.agent_rates(league, Weapon.operator)
    got = {a: rates.before(a, None) for a in ("jett", "kayo", "omen", "sova", "yoru")}
    assert got == {"jett": 3 / 12, "kayo": 0, "omen": 2 / 8, "sova": 1 / 4, "yoru": 0}
    day = build_db._day  # noqa: SLF001
    assert rates.before("jett", day(2)) == 1 / 4  # the first map only: round 4 held, 4 rounds
    assert rates.before("jett", day(1)) == 0  # nothing before the first map


def test_a_team_without_an_operator_has_no_holder(league: Connection) -> None:
    out = operator.build(league, OSCAR, "all")
    assert out is not None
    assert out.by_agent == []
    assert (out.main_holder, xn(out.changes_hands), xn(out.hold.attacker)) == (None, (0, 0), (0, 6))
    assert xn(out.league_opening_duels) == (0, 3)  # Tango's holders
    assert operator.build(league, TANGO, "nope") is None


# a holder change over one map is that map: hidden, 0 of 0, not a plain zero
def test_changes_hands_over_one_map_is_hidden(
    league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    held = {(TANGO, "all", ""): (Counter({"p1": 3}), Counter({True: 1}))}
    monkeypatch.setattr(operator, "holders", lambda _conn, _weapon: held)
    out = operator.build(league, TANGO, "all")
    assert out is not None
    assert out.changes_hands == Rate(x=0, n=0, unit=Unit.maps, hidden=True)


# a holder with under 2 kept maps is not on the players answer, so never named
def test_a_holder_under_the_player_floor_is_not_named(
    league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(operator, "pools", lambda _conn: {})
    out = operator.build(league, TANGO, "cup-2025")
    assert out is not None
    assert out.main_holder is None


@pytest.mark.parametrize("leader", ["one_map", "missing_handle"])
def test_an_unnamed_leader_does_not_promote_the_runner_up(tmp_path: Path, leader: str) -> None:
    data = build_db.tables()
    for row in data["loadouts"]:
        if leader == "one_map" and row["player_id"] == build_db.CID[0]:
            row["sniper"] = "operator"  # four rounds on one map, ahead of Ace and Bee's three
        if (
            leader == "missing_handle"
            and row["player_id"] == build_db.BEE[0]
            and row["game_id"] == "g1"
            and row["round"] == 3
        ):
            row["sniper"] = "operator"  # four rounds over three maps
    if leader == "missing_handle":
        data["rosters"] = [r for r in data["rosters"] if r["player_id"] != build_db.BEE[0]]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert out.main_holder is None


def test_tied_holders_are_ordered_by_handle_not_player_id(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    tied = _rates((1, "jett", 1, 4), (1, "sova", 1, 4))
    monkeypatch.setattr(operator, "agent_rates", lambda _conn, _weapon: tied)
    data = build_db.tables()
    for row in data["rosters"]:
        if row["player_id"] == build_db.ACE[0]:
            row["player_name"] = "Zed"
        elif row["player_id"] == build_db.BEE[0]:
            row["player_name"] = "Amy"
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert out.main_holder == "Amy"


def _operator_kill(game: str, rnd: int, killer: tuple[str, str], *, at: float | None) -> dict:
    row = {"game_id": game, "round": rnd, "t": 7.0, "killer_id": killer[0], "killer_team": TANGO}
    row |= {"victim_id": build_db.DOT[0], "victim_team": OSCAR, "weapon": "operator"}
    return row | ({"kx": at, "ky": at} if at is not None else {})


# a pickup is a round where a player with no Operator at the end of the buy phase killed with one
def test_pickups_count_operator_kills_by_a_player_who_did_not_hold_it(tmp_path: Path) -> None:
    data = build_db.tables()
    data["kills"] += [
        _operator_kill("g1", 3, build_db.ACE, at=10.0),  # pickup with a position
        _operator_kill("g2", 3, build_db.ACE, at=None),  # pickup without one
        _operator_kill("g1", 4, build_db.ACE, at=10.0),  # Ace holds it in round 4: not a pickup
    ]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert (xn(out.pickups), xn(out.pickups_precise)) == ((2, 3), (1, 2))
    assert (out.pickups.unit, out.pickups_precise.unit) == (Unit.rounds, Unit.rounds)


# no loadout row for the killer is an unknown state, not a player with no Operator
def test_a_killer_without_a_loadout_row_is_not_a_pickup(tmp_path: Path) -> None:
    data = build_db.tables()
    data["kills"].append(_operator_kill("g1", 3, build_db.ACE, at=10.0))
    data["loadouts"] = [
        r
        for r in data["loadouts"]
        if (r["game_id"], r["round"], r["player_id"]) != ("g1", 3, build_db.ACE[0])
    ]
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            out = operator.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert (xn(out.pickups), xn(out.pickups_precise)) == ((0, 1), (0, 0))


def test_no_operator_kills_no_pickups(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    assert (xn(out.pickups), xn(out.pickups_precise)) == ((0, 0), (0, 0))


def _with_weapon(tmp_path: Path, weapon: str) -> Engine:
    data = build_db.tables()
    for row in data["loadouts"]:
        if row["game_id"] == "g1" and row["round"] == 2 and row["player_id"] == build_db.BEE[0]:
            row["sniper"] = weapon
    return build_db.write(tmp_path / "build.duckdb", data)


# the other weapons read the loadout the same way, and the Operator's figures do not move
def test_another_weapon_counts_its_own_rounds(tmp_path: Path) -> None:
    engine = _with_weapon(tmp_path, "outlaw")
    try:
        with engine.connect() as conn:
            outlaw = operator.build(conn, TANGO, "all", None, Weapon.outlaw)
            marshal = operator.build(conn, TANGO, "all", None, Weapon.marshal)
            default = operator.build(conn, TANGO, "all")
            same = operator.build(conn, TANGO, "all", None, Weapon.operator)
    finally:
        engine.dispose()
    assert outlaw is not None
    assert marshal is not None
    assert default is not None
    assert (xn(outlaw.hold.attacker), xn(outlaw.hold.defender)) == ((1, 6), (0, 6))
    assert (xn(marshal.hold.attacker), xn(marshal.hold.defender)) == ((0, 6), (0, 6))
    assert marshal.main_holder is None
    assert default == same


def test_the_judge_counts_its_own_rounds(tmp_path: Path) -> None:
    engine = _with_weapon(tmp_path, "judge")
    try:
        with engine.connect() as conn:
            judge = operator.build(conn, TANGO, "all", None, Weapon.judge)
            outlaw = operator.build(conn, TANGO, "all", None, Weapon.outlaw)
    finally:
        engine.dispose()
    assert judge is not None
    assert outlaw is not None
    assert (xn(judge.hold.attacker), xn(judge.hold.defender)) == ((1, 6), (0, 6))
    assert (xn(outlaw.hold.attacker), xn(outlaw.hold.defender)) == ((0, 6), (0, 6))
