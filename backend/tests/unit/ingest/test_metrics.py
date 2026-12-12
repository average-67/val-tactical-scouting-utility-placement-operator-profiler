from val_scout.ingest.metrics import clock, operator_sources, round_at, sniper, spacing


def test_operator_sources() -> None:
    def lo(pid: str, rnd: int, money: int, weapon: str | None) -> dict:
        return {
            "game_id": "g",
            "round": rnd,
            "team_id": "t",
            "player_id": pid,
            "money": money,
            "sniper": weapon,
        }

    rows = [
        lo("a", 1, 500, "operator"),
        lo("b", 1, 3000, None),
        lo("a", 2, 3000, "operator"),
        lo("c", 3, 3000, "operator"),
        lo("d", 3, 200, None),
    ]
    start = {
        ("g", 1, "a"): (False, 5200),
        ("g", 1, "b"): (False, 3000),
        ("g", 2, "a"): (True, 3000),
        ("g", 3, "c"): (False, 3000),
        ("g", 3, "d"): (False, 5000),
    }
    operator_sources(rows, start)
    assert [r["op_source"] for r in rows] == ["bought", None, "kept", "dropped", None]


def test_sniper_is_the_first_tracked_weapon() -> None:
    assert sniper(["melee", "classic", "outlaw"]) == "outlaw"
    assert sniper(["melee", "vandal"]) is None


def test_the_judge_is_tracked_beside_the_snipers() -> None:
    assert sniper(["melee", "sheriff", "judge"]) == "judge"


def test_clock_counts_from_the_end_of_the_buy_phase() -> None:
    assert clock(110.004, 100.0) == 10.0
    assert clock(90.0, 100.0) == -10.0
    assert clock(90.0, None) is None


def test_spacing_counts_alive_attackers_far_from_the_spike() -> None:
    spike = {"x": 0.0, "y": 0.0}
    mates = [
        {"alive": True, "position": {"x": 100.0, "y": 0.0}},
        {"alive": True, "position": {"x": 1500.0, "y": 1.0}},  # just past 1500 cm
        {"alive": False, "position": {"x": 5000.0, "y": 0.0}},
        {"alive": True},  # no position
    ]
    assert spacing(spike, mates) == (2, 1)
    assert spacing({}, mates) == (0, 0)


def test_round_at_picks_the_last_round_started() -> None:
    assert round_at([10.0, 20.0], 5.0) is None
    assert round_at([10.0, 20.0], 10.0) == 0
    assert round_at([10.0, 20.0], 25.0) == 1
