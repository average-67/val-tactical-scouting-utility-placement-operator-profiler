from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from support.grid import write_json
from val_scout.ingest.open_access import (
    Catalog,
    OpenAccessSource,
    SeriesReader,
    event_parts,
    fill_patches,
    win_type,
)

if TYPE_CHECKING:
    from pathlib import Path

CATALOG = {
    "s1": {
        "tournament": {"name": "Cup (Group Stage: Week 1)"},
        "startTimeScheduled": "2026-03-01T10:00:00Z",
    }
}


def team(tid: str, side: str, score: int, agents: list[str], *, won: bool) -> dict[str, Any]:
    return {
        "id": tid,
        "name": f"Team {tid}",
        "side": side,
        "score": score,
        "won": won,
        "players": [
            {
                "id": f"{tid}{i}",
                "name": f"p{tid}{i}",
                "participationStatus": "active",
                "character": {"id": a, "name": a},
            }
            for i, a in enumerate(agents)
        ],
    }


def round_of(number: int, winner: str, objectives: list[str] | None = None) -> dict[str, Any]:
    def side(tid: str) -> dict[str, Any]:
        mine = tid == "A"
        return {
            "id": tid,
            "side": "attacker" if mine else "defender",
            "won": tid == winner,
            "deaths": 0,
            "objectives": [{"type": o} for o in objectives or []] if mine else [],
        }

    return {"sequenceNumber": number, "finished": True, "teams": [side("A"), side("B")]}


def state() -> dict[str, Any]:
    agents = ["jett", "omen", "sova", "viper", "kayo"]
    return {
        "id": "s1",
        "valid": True,
        "finished": True,
        "teams": [{"id": "A", "name": "Team A"}, {"id": "B", "name": "Team B"}],
        "games": [
            {
                "id": "g1",
                "sequenceNumber": 1,
                "finished": True,
                "startedAt": "2026-03-01T10:05:00Z",
                "titleVersion": {"name": "12.04"},
                "map": {"name": "lotus"},
                "teams": [
                    team("A", "attacker", 13, agents, won=True),
                    team("B", "defender", 11, [*agents[:4], ""], won=False),
                ],
                "segments": [round_of(2, "B"), round_of(1, "A", ["plantBomb", "explodeBomb"])],
            },
            {"id": "g2", "sequenceNumber": 2, "finished": False, "teams": [], "segments": []},
        ],
        "draftActions": [
            {
                "sequenceNumber": "1",
                "type": "ban",
                "drafter": {"id": "A"},
                "draftable": {"name": "bind"},
            },
            {
                "sequenceNumber": "2",
                "type": "pick",
                "drafter": {"id": "B"},
                "draftable": {"name": "lotus"},
            },
            {
                "sequenceNumber": "3",
                "type": "pick",
                "drafter": {"id": "A"},
                "draftable": {"name": "attacker"},
            },
            {
                "sequenceNumber": "4",
                "type": "pick",
                "drafter": {"id": "x"},
                "draftable": {"name": "split"},
            },
        ],
    }


def rows() -> dict[str, list[dict]]:
    return SeriesReader(Catalog(CATALOG)).read(state())


def test_event_and_stage_come_from_the_tournament_name() -> None:
    assert event_parts("Cup (Group Stage: Week 1)") == ("Cup", "Group Stage")
    assert event_parts("Plain Cup") == ("Plain Cup", None)


def test_a_finished_map_gives_games_teams_and_rounds_tagged_open_access() -> None:
    found = rows()
    assert [
        (g["game_id"], g["winner_team_id"], g["event"], g["stage"]) for g in found["games"]
    ] == [("g1", "A", "Cup", "Group Stage")]
    assert len(found["game_team"]) == 2
    assert [(r["round"], r["team_id"], r["won"]) for r in found["rounds"]] == [
        (1, "A", True),
        (1, "B", False),
        (2, "A", False),
        (2, "B", True),
    ]
    assert all(r["source"] == "open_access" for t in found.values() for r in t)


def test_rounds_are_read_in_order_and_say_how_they_were_won() -> None:
    won = {(r["round"], r["team_id"]): r for r in rows()["rounds"]}
    assert won[1, "A"]["win_type"] == "bombExploded"
    assert won[1, "B"]["win_type"] is None
    assert won[2, "B"]["won"]
    assert won[2, "B"]["win_type"] == "timeExpired"


def test_a_team_with_an_unnamed_agent_has_no_comp() -> None:
    assert [(c["team_id"], c["comp"]) for c in rows()["comps"]] == [
        ("A", "jett kayo omen sova viper")
    ]


def test_the_side_pick_belongs_to_the_map_before_it() -> None:
    found = rows()
    assert [(s["seq"], s["team_id"], s["side"], s["map"]) for s in found["side_choices"]] == [
        (3, "A", "attacker", "lotus")
    ]
    assert [(v["seq"], v["team_id"], v["action"]) for v in found["vetoes"]] == [
        (1, "A", "ban"),
        (2, "B", "pick"),
        (4, None, "decider"),
    ]


def test_a_series_without_a_start_takes_the_schedule_and_an_hour_per_map() -> None:
    s = state()
    del s["games"][0]["startedAt"]
    found = SeriesReader(Catalog(CATALOG)).read(s)
    assert found["games"][0]["started_at"] == datetime(2026, 3, 1, 10, tzinfo=UTC)


def test_win_type_falls_back_to_elimination() -> None:
    assert win_type({"side": "attacker"}, {"deaths": 5}) == "opponentEliminated"
    assert win_type({"side": "attacker"}, {"deaths": 2}) is None


def test_a_missing_patch_takes_the_nearest_earlier_one() -> None:
    found = rows()
    found["games"][0]["patch"] = None
    for name in ("game_team", "team_round"):
        for r in found[name]:
            r["patch"] = None
    known = [
        (datetime(2026, 1, 1, tzinfo=UTC), "11.0"),
        (datetime(2026, 2, 1, tzinfo=UTC), "11.5"),
        (datetime(2026, 4, 1, tzinfo=UTC), "12.0"),
    ]
    fill_patches(found, known)
    assert found["games"][0]["patch"] == "11.5"
    assert {r["patch"] for r in found["team_round"]} == {"11.5"}


def test_the_source_reads_valid_finished_states_one_by_one_and_skips_known_series(
    tmp_path: Path,
) -> None:
    (tmp_path / "state").mkdir()
    write_json(tmp_path / "catalog.json.zst", {"series": CATALOG})
    write_json(tmp_path / "state" / "s1.json.zst", {"data": {"seriesState": state()}})
    other = {**state(), "id": "s2"}
    write_json(tmp_path / "state" / "s2.json.zst", {"data": {"seriesState": other}})
    unfinished = {**state(), "id": "s3", "finished": False}
    write_json(tmp_path / "state" / "s3.json.zst", {"data": {"seriesState": unfinished}})
    seen: list[str] = []
    out = OpenAccessSource(tmp_path).read({"s1"}, lambda sid, _: seen.append(sid))
    assert seen == ["s1"]
    assert {g["series_id"] for g in out["games"]} == {"s2"}
