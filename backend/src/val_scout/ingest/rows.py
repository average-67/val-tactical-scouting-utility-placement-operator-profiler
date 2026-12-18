# What one series yields: the row types and the step from the reader's collected state to rows.


import math
from collections import Counter
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

import orjson

from val_scout.ingest.metrics import clock, operator_sources, round_at
from val_scout.ingest.stream import lines, ts

if TYPE_CHECKING:
    from pathlib import Path

    from val_scout.ingest.game import FeedReader


MIN_VIEW = 0.5  # a shorter view vector is not a direction


@dataclass(slots=True)
class Round:
    game_id: str
    number: int
    started: float
    start_event: str | None = None
    freeze_end: float | None = None
    winner: str | None = None
    win_type: str | None = None
    win_event: str | None = None
    won_at: float | None = None
    ended_at: float | None = None
    sides: dict[str, str] = field(default_factory=dict)
    sampled: int = 0  # the attacker positions taken, one per window end


@dataclass(slots=True)
class SeriesRows:
    rounds: list[dict] = field(default_factory=list)
    loadouts: list[dict] = field(default_factory=list)
    kills: list[dict] = field(default_factory=list)
    plants: list[dict] = field(default_factory=list)
    abilities: list[dict] = field(default_factory=list)
    sniper_positions: list[dict] = field(default_factory=list)
    attacker_positions: list[dict] = field(default_factory=list)
    defender_positions: list[dict] = field(default_factory=list)
    damage_events: list[dict] = field(default_factory=list)
    orb_captures: list[dict] = field(default_factory=list)
    defuses: list[dict] = field(default_factory=list)
    spike_events: list[dict] = field(default_factory=list)
    round_clock: list[dict] = field(default_factory=list)
    timeouts: list[dict] = field(default_factory=list)
    round_times: list[dict] = field(default_factory=list)
    vetoes: list[dict] = field(default_factory=list)
    stats: Counter = field(default_factory=Counter)  # counts for the ingest report, not a table


def unit_view(view: dict | None) -> dict:
    if not view:
        return {"vx": None, "vy": None, "vz": None}
    size = math.sqrt(sum(view[k] ** 2 for k in "xyz"))
    if size < MIN_VIEW:
        return {"vx": None, "vy": None, "vz": None}
    return {"vx": view["x"] / size, "vy": view["y"] / size, "vz": view["z"] / size}


# This includes buy-phase casts that the GRID feed misses (`in_grid: false`).
def read_casts(path: Path) -> list[dict]:
    casts = []
    for line in lines(path):
        c = orjson.loads(line)
        frame = c.get("interpolated")
        if c.get("quality") == "gap_exceeded":
            before, after = c.get("frame_before"), c.get("frame_after")
            frame = min((f for f in (before, after) if f), key=lambda f: abs(f["offset_ms"]))
        if not frame or not c.get("ability"):
            continue
        casts.append(
            {
                "eid": c.get("grid_event_id"),
                "game_id": c["game_id"],
                "at": ts(c["occurred_at"]),
                "player_id": c["player_id"],
                "ability": c["ability"],
                "x": frame["position"]["x"],
                "y": frame["position"]["y"],
                "precise": True,
                "slot": c.get("slot"),
                **unit_view(frame.get("view")),
            }
        )
    return casts


def _kept(reader: FeedReader, rows: list[dict], valid_round: set) -> list[dict]:
    return [
        {k: v for k, v in row.items() if k != "eid"}
        for row in rows
        if (row["game_id"], row["round"]) in valid_round and row["eid"] not in reader.reverted
    ]


def _timed(reader: FeedReader, rows: list[dict], valid: dict[tuple, Round]) -> list[dict]:
    return [
        {
            **{k: v for k, v in row.items() if k not in ("eid", "at")},
            "t": clock(row["at"], valid[row["game_id"], row["round"]].freeze_end),
        }
        for row in rows
        if (row["game_id"], row["round"]) in valid and row["eid"] not in reader.reverted
    ]


def _round_time(r: Round) -> dict:
    return {
        "game_id": r.game_id,
        "round": r.number,
        "freeze_seconds": None if r.freeze_end is None else round(r.freeze_end - r.started, 2),
        "live_seconds": None if r.won_at is None else clock(r.won_at, r.freeze_end),
        "end_seconds": None if r.ended_at is None else clock(r.ended_at, r.freeze_end),
    }


def _damage_check(out: SeriesRows, reader: FeedReader, valid: dict[tuple, Round]) -> None:
    summed: Counter = Counter()
    for d in out.damage_events:
        summed[d["game_id"], d["round"], d["attacker_id"]] += d["amount"]
    reported = {k: v for k, v in reader.damage.dealt.items() if k[:2] in valid}
    out.stats["damage:attacker_rounds"] = len(reported)
    out.stats["damage:sum_matches"] = sum(summed[k] == v for k, v in reported.items())


def _voided(reader: FeedReader, cast: dict) -> bool:
    return any(g == cast["game_id"] and a <= cast["at"] <= b for g, a, b in reader.voids)


def _count(reader: FeedReader, out: SeriesRows, by_game: dict[str, list[Round]]) -> None:
    stats = out.stats
    stats.update(reader.stats)
    stats["state:full"], stats["state:partial"] = reader.state.full, reader.state.partial
    stats["games:with_rounds"] = len(by_game)
    stats["rounds"] = sum(len(v) for v in by_game.values())
    stats["rounds:no_winner"] = sum(r.winner is None for v in by_game.values() for r in v)
    stats["rounds:voided"] = len(reader.voids)
    stats["operator:held"] = sum(lo["sniper"] == "operator" for lo in out.loadouts)
    stats.update(
        f"operator:{lo['op_source']}" for lo in out.loadouts if lo["op_source"] is not None
    )


def series_rows(reader: FeedReader, casts: list[dict] | None = None) -> SeriesRows:
    out = SeriesRows()
    by_game: dict[str, list[Round]] = {}
    for r in sorted(reader.rounds.values(), key=lambda round_: round_.started):
        if r.game_id in reader.valid:
            by_game.setdefault(r.game_id, []).append(r)
    for game_rounds in by_game.values():
        for r in game_rounds:
            out.rounds.extend(
                {
                    "game_id": r.game_id,
                    "round": r.number,
                    "team_id": team,
                    "side": side,
                    "won": r.winner == team,
                    "win_type": r.win_type if r.winner == team else None,
                    "decided": r.winner is not None,
                }
                for team, side in r.sides.items()
            )
    valid_round = {(r["game_id"], r["round"]) for r in out.rounds}
    out.loadouts = [v for k, v in reader.loadouts.items() if k[:2] in valid_round]
    operator_sources(out.loadouts, reader.start)
    _count(reader, out, by_game)
    out.kills = _kept(reader, reader.kills, valid_round)
    out.plants = _kept(reader, reader.plants, valid_round)
    out.vetoes = reader.vetoes
    rounds = {k: r for k, r in reader.rounds.items() if k in valid_round}
    for name, found in reader.extra.items():
        setattr(out, name, _timed(reader, found, rounds))
    out.round_times = [
        _round_time(r) for r in sorted(rounds.values(), key=lambda x: (x.game_id, x.number))
    ]
    _damage_check(out, reader, rounds)
    out.defender_positions = [
        v for k, v in reader.defender_positions.items() if k[:2] in valid_round
    ]
    out.sniper_positions = [v for k, v in reader.sniper_positions.items() if k[:2] in valid_round]
    out.attacker_positions = [
        v for k, v in reader.attacker_positions.items() if k[:2] in valid_round
    ]
    for c in reader.grid_casts if casts is None else casts:
        game_rounds = by_game.get(c["game_id"])
        if not game_rounds or c["eid"] in reader.reverted or _voided(reader, c):
            continue
        i = round_at([r.started for r in game_rounds], c["at"])
        if i is None:
            continue
        r = game_rounds[i]
        team = reader.team_of.get((r.game_id, c["player_id"]))
        if team is None or r.freeze_end is None:
            continue
        out.abilities.append(
            {
                "game_id": r.game_id,
                "round": r.number,
                "t": clock(c["at"], r.freeze_end),
                "player_id": c["player_id"],
                "team_id": team,
                "side": r.sides.get(team, ""),
                "ability": c["ability"],
                "x": c["x"],
                "y": c["y"],
                "precise": c["precise"],
                "vx": c.get("vx"),
                "vy": c.get("vy"),
                "vz": c.get("vz"),
                "slot": c["slot"],
            }
        )
    return out
