# GRID-shaped fixture data built in code (never the real data repo).

import json
from compression import zstd
from typing import TYPE_CHECKING

from val_scout.ingest.build import ingest

if TYPE_CHECKING:
    from pathlib import Path

G = "g1"


def env(at: str, *events: dict) -> dict:
    return {"occurredAt": at, "events": list(events)}


def player(pid: str, items: list[str]) -> dict:
    return {
        "id": pid,
        "character": {"id": "jett"},
        "loadoutValue": 4700 if "operator" in items else 800,
        "money": 0,
        "inventory": {"items": [{"id": i} for i in items]},
    }


FEED = [
    env(
        "2025-01-01T00:00:00.000Z",
        {
            "type": "game-started-round",
            "actor": {"id": G, "stateDelta": {"segments": [{"sequenceNumber": 1}]}},
        },
    ),
    env(
        "2025-01-01T00:00:30.000Z",
        {
            "type": "round-ended-freezetime",
            "seriesState": {
                "games": [
                    {
                        "id": G,
                        "teams": [
                            {
                                "id": "A",
                                "side": "defender",
                                "players": [player("p1", ["melee", "operator"])],
                            },
                            {
                                "id": "B",
                                "side": "attacker",
                                "players": [player("p2", ["melee", "classic"])],
                            },
                        ],
                    }
                ]
            },
        },
    ),
    env(
        "2025-01-01T00:00:40.000Z",
        {
            "type": "player-killed-player",
            "actor": {
                "id": "p1",
                "stateDelta": {"round": {"weaponKills": {"operator": 1}}},
                "state": {"teamId": "A", "game": {"position": {"x": 1, "y": 2}}},
            },
            "target": {
                "id": "p2",
                "state": {"teamId": "B", "game": {"position": {"x": 3, "y": 4}}},
            },
        },
    ),
    env(
        "2025-01-01T00:00:50.000Z",
        {
            "type": "team-won-round",
            "actor": {"id": "A", "state": {"round": {"winType": "opponentEliminated"}}},
            "target": {"state": {"sequenceNumber": 1}},
        },
    ),
    env("2025-01-01T00:00:51.000Z", {"type": "player-damaged-player"}),
]
CASTS = [
    {
        "game_id": G,
        "occurred_at": "2025-01-01T00:00:20.000Z",
        "player_id": "p1",
        "ability": "trapwire",
        "quality": "ok",
        "interpolated": {"position": {"x": 5, "y": 6}},
    },
    {
        "game_id": G,
        "occurred_at": "2025-01-01T00:00:45.000Z",
        "player_id": "p2",
        "ability": None,
        "quality": "missing_both",
        "interpolated": None,
    },
]


def write(path: Path, rows: list[dict]) -> None:
    with zstd.open(path, "wt", encoding="utf-8") as f:
        f.writelines(json.dumps(r, separators=(",", ":")) + "\n" for r in rows)


def write_json(path: Path, data: object) -> None:
    with zstd.open(path, "wt", encoding="utf-8") as f:
        f.write(json.dumps(data))


def feed_for(game_id: str, day: str, winner: str = "A") -> list[dict]:
    feed = json.loads(json.dumps(FEED).replace(G, game_id).replace("2025-01-01", day))
    feed[3]["events"][0]["actor"]["id"] = winner
    return feed


def casts_for(game_id: str, day: str) -> list[dict]:
    return json.loads(json.dumps(CASTS).replace(G, game_id).replace("2025-01-01", day))


HEADER = (
    "title,series_id,game_id,game_number,map,patch,started_at,finished,winner_team_id,"
    "team1_id,team1_name,team1_side,team1_score,team2_id,team2_name,team2_side,team2_score,"
    "session,session_valid\n"
)
ROSTER_HEADER = (
    "title,series_id,game_id,game_number,team_id,team_name,side,player_id,player_name,"
    "character_id,character_name,participation_status,session\n"
)
# game id -> (series id, day, winner, team scores A/B, agent, map): g2 comes later and B wins it;
# g3 is the only Ascent map of the event, a unit hosted mode leaves out; g4 repeats g1's agent on
# Lotus, so a player-and-agent row spans 2 maps and hosted mode publishes it
SPECS = {
    G: ("s1", "2025-01-01", "A", (13, 5), "jett", "lotus"),
    "g2": ("s2", "2025-03-01", "B", (5, 13), "omen", "lotus"),
    "g3": ("s3", "2025-04-01", "A", (13, 7), "jett", "ascent"),
    "g4": ("s4", "2025-05-01", "B", (9, 13), "jett", "lotus"),
}


def make_grid(root: Path, games: tuple[str, ...] = (G,)) -> Path:
    (root / "meta").mkdir(parents=True)
    (root / "val").mkdir()
    rows, rosters, series = (
        [HEADER],
        [ROSTER_HEADER],
        ["series_id,event,stage,scheduled_start,teams,file,ability_supplement"],
    )
    for gid in games:
        sid, day, winner, (a, b), agent, map_name = SPECS[gid]
        rows.append(
            f"val,{sid},{gid},1,{map_name},11.0,{day}T00:00:00.000Z,True,{winner},A,Alpha,defender,{a},"
            f"B,Beta,attacker,{b},1,True\n"
        )
        for team, name, side, pid, pname in (
            ("A", "Alpha", "defender", "p1", "one"),
            ("B", "Beta", "attacker", "p2", "two"),
        ):
            rosters.append(
                f"val,{sid},{gid},1,{team},{name},{side},{pid},{pname},{agent},{agent},active,1\n"
            )
        name = "f.zst" if gid == G else f"f_{sid}.zst"
        casts_name = "s.zst" if gid == G else f"s_{sid}.zst"
        series.append(f"{sid},Cup,Final,{day}T00:00:00Z,Alpha vs Beta,val/{name},val/{casts_name}")
        write(root / "val" / name, feed_for(gid, day, winner))
        write(root / "val" / ("s.zst" if gid == G else f"s_{sid}.zst"), casts_for(gid, day))
    (root / "meta" / "games.csv").write_text("".join(rows))
    (root / "meta" / "rosters.csv").write_text("".join(rosters))
    (root / "meta" / "players.csv").write_text("title,player_id,name\nval,p1,one\n")
    (root / "val" / "series.csv").write_text("\n".join(series) + "\n")
    return root


# the build database ingest writes from a fixture GRID repo of `games`
def build_db(root: Path, games: tuple[str, ...]) -> Path:
    out = root / f"build{len(games)}.duckdb"
    ingest(make_grid(root / f"grid{len(games)}", games), out, workers=1)
    return out
