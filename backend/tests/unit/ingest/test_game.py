from typing import TYPE_CHECKING

from support.grid import FEED, env, player, write
from val_scout.ingest.game import read_series

if TYPE_CHECKING:
    from pathlib import Path

G = "g1"


def test_feed_and_supplement(grid_dir: Path) -> None:
    rows = read_series("s", grid_dir / "val" / "f.zst", grid_dir / "val" / "s.zst", {G})
    assert {(r["team_id"], r["side"], r["won"]) for r in rows.rounds} == {
        ("A", "defender", True),
        ("B", "attacker", False),
    }
    assert [r["sniper"] for r in rows.loadouts if r["player_id"] == "p1"] == ["operator"]
    assert rows.kills[0]["weapon"] == "operator"
    assert rows.kills[0]["t"] == 10
    # buy-phase cast from the supplement keeps its round, team and a negative clock
    assert [(c["ability"], c["team_id"], c["t"]) for c in rows.abilities] == [
        ("trapwire", "A", -10)
    ]


def test_invalid_game_is_dropped(grid_dir: Path) -> None:
    rows = read_series("s", grid_dir / "val" / "f.zst", None, set())
    assert not rows.rounds
    assert not rows.kills


def test_reversed_kill_is_dropped_and_veto_kept(tmp_path: Path) -> None:
    ghost = {**FEED[2]["events"][0], "id": "k2"}
    feed = [
        env(
            "2024-12-31T23:59:00.000Z",
            {
                "type": "team-banned-map",
                "actor": {"type": "team", "id": "A"},
                "target": {"id": "bind"},
            },
        ),
        env(
            "2024-12-31T23:59:01.000Z",
            {
                "type": "series-picked-map",
                "actor": {"type": "series", "id": "s"},
                "target": {"id": "lotus"},
            },
        ),
        *FEED[:3],
        env("2025-01-01T00:00:41.000Z", ghost),
        env("2025-01-01T00:00:42.000Z", {"type": "player-!killed-player", "revertedEventId": "k2"}),
        *FEED[3:],
    ]
    write(tmp_path / "f.zst", feed)
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    assert len(rows.kills) == 1
    assert [(v["action"], v["team_id"], v["map"]) for v in rows.vetoes] == [
        ("ban", "A", "bind"),
        ("decider", None, "lotus"),
    ]


def test_reverted_veto_steps_are_dropped_and_renumbered(tmp_path: Path) -> None:
    events = [
        {
            "type": "team-banned-map",
            "id": "ban",
            "actor": {"type": "team", "id": "A"},
            "target": {"id": "bind"},
        },
        {
            "type": "team-picked-map",
            "id": "pick",
            "actor": {"type": "team", "id": "B"},
            "target": {"id": "lotus"},
        },
        {"type": "team-!banned-map", "revertedEventId": "ban"},
    ]
    write(tmp_path / "f.zst", feed_of(*events))

    rows = read_series("s", tmp_path / "f.zst", None, set())

    assert rows.vetoes == [
        {"series_id": "s", "seq": 1, "team_id": "B", "action": "pick", "map": "lotus"}
    ]


def test_reversed_kill_restores_operator_tracking(tmp_path: Path) -> None:
    freeze = {
        "type": "round-ended-freezetime",
        "seriesState": {
            "games": [
                {
                    "id": G,
                    "teams": [
                        {"id": "A", "side": "defender", "players": [player("p1", ["melee"])]},
                        {
                            "id": "B",
                            "side": "attacker",
                            "players": [player("p2", ["melee", "operator"])],
                        },
                    ],
                }
            ]
        },
    }
    kill_event = {**FEED[2]["events"][0], "id": "k1"}
    undo = {"type": "player-!killed-player", "revertedEventId": "k1"}
    positions = {
        "type": "player-damaged-player",
        "seriesState": {
            "games": [
                {
                    "id": G,
                    "teams": [
                        {"id": "B", "players": [{"id": "p2", "position": {"x": 12, "y": 34}}]}
                    ],
                }
            ]
        },
    }
    write(tmp_path / "f.zst", feed_of(started("r1"), freeze, kill_event, undo, positions))

    rows = read_series("s", tmp_path / "f.zst", None, {G})

    assert [(p["player_id"], p["weapon"], p["x"], p["y"]) for p in rows.sniper_positions] == [
        ("p2", "operator", 12, 34)
    ]


def started(eid: str, state: dict | None = None, *, full: bool = True) -> dict:
    event = {**FEED[0]["events"][0], "id": eid, "includesFullState": full}
    if state:
        event["seriesState"] = state
    return event


def feed_of(*events: dict) -> list[dict]:
    return [env(f"2025-01-01T00:00:{i:02d}.000Z", e) for i, e in enumerate(events)]


def test_partial_state_merges_into_the_last_full_one(tmp_path: Path) -> None:
    full = {
        "games": [
            {
                "id": G,
                "teams": [
                    {
                        "id": "A",
                        "side": "defender",
                        "players": [{**player("p1", ["melee"]), "money": 5200}],
                    },
                    {
                        "id": "B",
                        "side": "attacker",
                        "players": [player("p2", ["melee", "classic"])],
                    },
                ],
            }
        ]
    }
    partial = {
        "games": [
            {
                "id": G,
                "teams": [
                    {
                        "id": "A",
                        "players": [
                            {
                                "id": "p1",
                                "money": 500,
                                "inventory": {"items": [{"id": "melee"}, {"id": "operator"}]},
                            }
                        ],
                    }
                ],
            }
        ]
    }
    frozen = {**FEED[1]["events"][0], "includesFullState": False, "seriesState": partial}
    write(tmp_path / "f.zst", feed_of(started("r1", full), frozen))
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    by_player = {lo["player_id"]: lo for lo in rows.loadouts}
    assert by_player["p1"]["agent"] == "jett"  # only in the full state
    assert by_player["p1"]["sniper"] == "operator"  # from the partial one
    assert by_player["p2"]["side"] == "attacker"  # a team missing from the partial state stays
    assert by_player["p1"]["side"] == "defender"
    assert rows.stats["operator:bought"] == 1
    assert rows.stats["state:freeze-end:partial"] == 1


def kill(eid: str) -> dict:
    return {**FEED[2]["events"][0], "id": eid}


def test_restarted_round_drops_what_was_read_in_it(tmp_path: Path) -> None:
    undo = {"type": "game-!started-round", "revertedEventId": "r1", "actor": {"id": G}}
    events = [
        started("r1"),
        kill("k1"),
        undo,
        started("r2"),
        FEED[1]["events"][0],
        kill("k2"),
        FEED[3]["events"][0],
    ]
    write(tmp_path / "f.zst", feed_of(*events))
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    assert len(rows.kills) == 1
    assert len(rows.rounds) == 2
    assert rows.stats["reverted:game-!started-round"] == 1
    assert rows.stats["rounds:voided"] == 1
    assert rows.stats["unmatched:game-!started-round"] == 0


def test_reversed_game_start_drops_the_game(tmp_path: Path) -> None:
    begin = {
        "type": "series-started-game",
        "id": "sg",
        "actor": {"type": "series", "id": "s"},
        "target": {"type": "game", "id": G},
    }
    undo = {"type": "series-!started-game", "revertedEventId": "sg", "actor": {"id": "s"}}
    events = [begin, started("r1"), FEED[1]["events"][0], kill("k1"), FEED[3]["events"][0], undo]
    write(tmp_path / "f.zst", feed_of(*events))
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    assert not rows.rounds
    assert not rows.kills
    assert not rows.loadouts
    assert rows.stats["reverted:series-!started-game"] == 1
    assert rows.stats["check:rolled_back"] == 1


def test_stats_count_rounds_without_a_winner(tmp_path: Path) -> None:
    write(tmp_path / "f.zst", feed_of(*FEED[0]["events"], *FEED[1]["events"], kill("k1")))
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    assert rows.stats["rounds"] == 1
    assert rows.stats["rounds:no_winner"] == 1
    assert rows.rounds[0]["decided"] is False


def test_attackers_are_sampled_at_each_window_end_from_the_state_then(tmp_path: Path) -> None:
    def moved(at: str, x: int, y: int, *, alive: bool = True) -> dict:
        team = {"id": "B", "players": [{"id": "p2", "alive": alive, "position": {"x": x, "y": y}}]}
        state = {"games": [{"id": G, "teams": [team]}]}
        event = {"type": "player-damaged-player", "seriesState": state}
        return env(f"2025-01-01T{at}.000Z", event)

    frozen = FEED[1]  # the buy phase ends at 00:00:30
    second = {"id": G, "stateDelta": {"segments": [{"sequenceNumber": 2}]}}
    feed = [
        FEED[0],
        frozen,
        moved("00:00:45", 1, 1),
        moved("00:00:52", 2, 2),  # 22 s: the first line after 20 s is the sample
        moved("00:00:55", 3, 3),
        moved("00:01:11", 4, 4, alive=False),  # 41 s: the 40 s sample
        env("2025-01-01T00:01:20.000Z", started("r2", None) | {"actor": second}),
        *FEED[3:],
    ]
    write(tmp_path / "f.zst", feed)
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    assert [(p["window_end"], p["t"], p["x"], p["alive"]) for p in rows.attacker_positions] == [
        (20, 22.0, 2, True),
        (40, 41.0, 4, False),
    ]
    assert {(p["player_id"], p["team_id"], p["round"]) for p in rows.attacker_positions} == {
        ("p2", "B", 1)
    }


def objective_feed() -> list:
    def player_event(kind: str, target: dict, actor: str = "p1") -> dict:
        state = {"teamId": "A", "game": {"position": {"x": 7, "y": 8}}}
        return {"id": kind, "type": kind, "actor": {"id": actor, "state": state}, "target": target}

    def clock(seconds: int) -> dict:
        delta = {"clock": {"currentSeconds": seconds}}
        return {"type": "game-set-gameClock", "actor": {"id": G, "stateDelta": delta}}

    return [
        *FEED[:2],
        env("2025-01-01T00:00:31.000Z", clock(70)),
        env(
            "2025-01-01T00:00:32.000Z",
            player_event("player-completed-captureUltimateOrb", {"id": "o"}),
        ),
        env("2025-01-01T00:00:33.000Z", player_event("player-pickedUp-item", {"id": "spike"})),
        env("2025-01-01T00:00:34.000Z", player_event("player-pickedUp-item", {"id": "vandal"})),
        env(
            "2025-01-01T00:00:35.000Z",
            player_event("player-completed-beginDefuseBomb", {"id": "b"}),
        ),
        env("2025-01-01T00:00:36.000Z", {"type": "freezetime-started-timeout"}),
        env("2025-01-01T00:00:38.000Z", {"type": "freezetime-ended-timeout"}),
        *FEED[3:5],
        env("2025-01-01T00:00:52.000Z", {"type": "game-ended-round", "actor": {"id": G}}),
    ]


def test_objective_events_clock_and_timeouts_become_rows(tmp_path: Path) -> None:
    write(tmp_path / "f.zst", objective_feed())
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    assert [(r["player_id"], r["t"], r["x"]) for r in rows.orb_captures] == [("p1", 2.0, 7)]
    assert [(r["action"], r["t"]) for r in rows.spike_events] == [("pickup", 3.0)]
    assert [(r["step"], r["t"]) for r in rows.defuses] == [("start", 5.0)]
    assert [(r["round"], r["t"], r["seconds"]) for r in rows.round_clock] == [(1, 1.0, 70)]
    assert [(r["round"], r["t"], r["seconds"]) for r in rows.timeouts] == [(1, 6.0, 2.0)]
    assert [
        (r["round"], r["freeze_seconds"], r["live_seconds"], r["end_seconds"])
        for r in rows.round_times
    ] == [(1, 30.0, 20.0, 22.0)]


def plant(eid: str, *, by_team: bool) -> dict:
    player_actor = {"type": "player", "id": "p1"}
    state = {"teamId": "B", "game": {"position": {"x": 7, "y": 8}}}
    return {
        "id": eid,
        "type": f"{'team' if by_team else 'player'}-completed-plantBomb",
        "actor": {"type": "team", "id": "B", "state": {}}
        if by_team
        else {**player_actor, "state": state},
        "target": {"id": "plantBomb"},
    }


def test_a_plant_without_a_planter_is_still_a_plant(tmp_path: Path) -> None:
    write(
        tmp_path / "f.zst",
        [
            *FEED[:2],
            env("2025-01-01T00:00:45.000Z", plant("e1", by_team=True)),
            *FEED[2:],
        ],
    )
    (found,) = read_series("s", tmp_path / "f.zst", None, {G}).plants
    assert (found["team_id"], found["round"], found["t"]) == ("B", 1, 15.0)
    unknown = ("player_id", "x", "y", "attackers_alive", "attackers_far")
    assert [found[k] for k in unknown] == [None] * 5


def test_a_reversed_team_plant_is_dropped(tmp_path: Path) -> None:
    undo = {"type": "team-!completed-plantBomb", "revertedEventId": "e1"}
    feed = [
        *FEED[:2],
        env("2025-01-01T00:00:45.000Z", plant("e1", by_team=True)),
        env("2025-01-01T00:00:46.000Z", undo),
        env("2025-01-01T00:00:50.000Z", plant("e2", by_team=False)),
        *FEED[2:],
    ]
    write(tmp_path / "f.zst", feed)
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    assert [(p["player_id"], p["x"], p["t"]) for p in rows.plants] == [("p1", 7, 20.0)]


FREEZE_END, ROUND_END = "round-ended-freezetime", "game-ended-round"


def held(points: int, side: str = "defender", charges: dict[str, int] | None = None) -> dict:
    abilities = [{"id": a, "charges": n} for a, n in (charges or {}).items()]
    p1 = {**player("p1", ["melee"]), "abilities": abilities, "ultimatePoints": points}
    return {"games": [{"id": G, "teams": [{"id": "A", "side": side, "players": [p1]}]}]}


def at_mark(kind: str, points: int, **charges: int) -> dict:
    return {"type": kind, "seriesState": held(points, charges=charges)}


def begins(number: int, points: int, side: str = "defender") -> dict:
    segments = [{"sequenceNumber": number}]
    actor = {"id": G, "stateDelta": {"segments": segments}}
    return {**started(f"r{number}", held(points, side)), "actor": actor}


def rounds_of(tmp_path: Path, *events: dict) -> list[tuple]:
    write(tmp_path / "f.zst", feed_of(*events))
    rows = read_series("s", tmp_path / "f.zst", None, {G})
    return [(lo["round"], lo.get("unused"), lo.get("ult")) for lo in rows.loadouts]


def test_the_end_of_a_round_tells_the_charges_left_and_a_used_ultimate(tmp_path: Path) -> None:
    unparsed_use = at_mark("player-picked-up", 0, smoke=1, molly=0)
    assert rounds_of(
        tmp_path,
        begins(1, 6),
        at_mark(FREEZE_END, 6, smoke=2, flash=1, molly=1),
        unparsed_use,
        at_mark(ROUND_END, 1),
        begins(2, 1),
        at_mark(FREEZE_END, 1, smoke=2, flash=1),
        at_mark(ROUND_END, 3, smoke=0),
        begins(3, 3),
        at_mark(FREEZE_END, 3, smoke=2),
    ) == [(1, "smoke:1,flash:1", True), (2, "flash:1", False), (3, None, None)]


def test_an_ultimate_still_up_at_the_end_of_a_round_counts_for_it_unless_the_sides_change(
    tmp_path: Path,
) -> None:
    pit = {"viper's-pit": 1}
    assert rounds_of(
        tmp_path,
        begins(1, 0),
        at_mark(FREEZE_END, 0, smoke=1),
        at_mark(ROUND_END, 9, **pit),
        begins(2, 0),
        at_mark(FREEZE_END, 0, smoke=1),
        at_mark(ROUND_END, 9, **pit),
        begins(3, 0, side="attacker"),
        at_mark(FREEZE_END, 0),
    ) == [(1, "smoke:1", True), (2, "smoke:1,viper's-pit:1", False), (3, None, None)]
