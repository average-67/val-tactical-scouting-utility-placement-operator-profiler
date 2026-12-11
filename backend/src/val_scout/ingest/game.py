# Only lines with events needed for scouting are parsed (see `FeedReader.feed`).


import json
from collections import Counter
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from val_scout.ingest.metrics import clock, operator_sources, round_at, sniper, spacing
from val_scout.ingest.stream import StateTracker, lines, ts

if TYPE_CHECKING:
    from collections.abc import Callable
    from pathlib import Path

WANTED = (
    "game-started-round",
    "round-ended-freezetime",
    "team-won-round",
    "player-killed-player",
    "player-completed-plantBomb",
    "player-used-ability",
    "team-banned-map",
    "team-picked-map",
    "series-picked-map",
    "series-started-game",
)
# a `!` before the action reverses an earlier event, named by `revertedEventId`
VETO_REVERSALS = ("team-!banned-map", "team-!picked-map", "series-!picked-map")
REVERSALS = (
    "player-!used-ability",
    "player-!killed-player",
    "player-!completed-plantBomb",
    "team-!won-round",
    "game-!started-round",
    "series-!started-game",
    *VETO_REVERSALS,
)
# events read only for the positions of every player in their state
TRACKED = ("player-damaged-player", "game-set-gameClock")
NAMED = (*WANTED, *REVERSALS)
ROW_EVENTS = frozenset((*NAMED, *TRACKED))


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
    sides: dict[str, str] = field(default_factory=dict)


@dataclass(slots=True)
class SeriesRows:
    rounds: list[dict] = field(default_factory=list)
    loadouts: list[dict] = field(default_factory=list)
    kills: list[dict] = field(default_factory=list)
    plants: list[dict] = field(default_factory=list)
    abilities: list[dict] = field(default_factory=list)
    sniper_positions: list[dict] = field(default_factory=list)
    vetoes: list[dict] = field(default_factory=list)
    stats: Counter = field(default_factory=Counter)  # counts for the ingest report, not a table


class FeedReader:
    def __init__(self, series_id: str, valid_games: set[str]) -> None:
        self.series_id = series_id
        self.valid = valid_games
        self.game: str | None = None
        self.rounds: dict[tuple[str, int], Round] = {}
        self.current: Round | None = None
        self.loadouts: dict[tuple[str, int, str], dict] = {}
        self.start: dict[
            tuple[str, int, str], tuple[bool, int | None]
        ] = {}  # (holds an Operator, money)
        self.kills: list[dict] = []
        self.plants: list[dict] = []
        self.grid_casts: list[dict] = []
        self.team_of: dict[tuple[str, str], str] = {}  # (game, player) -> team
        self.snipers: dict[str, str] = {}  # player -> sniper, this round, while alive
        self.killed_snipers: dict[str, tuple[str, str]] = {}
        self.sniper_positions: dict[tuple[str, int, str, int], dict] = {}
        self.vetoes: list[dict] = []
        self.veto_events: dict[str, dict] = {}
        self.reverted: set[str] = set()  # event IDs undone by a later `!` event
        self.state = StateTracker()
        self.game_starts: dict[str, str] = {}  # `series-started-game` event ID -> game ID
        self.voids: list[tuple[str, float, float]] = []  # (game, from, to): time of undone play
        self.stats: Counter = Counter()

    # Every event updates state; a line with none of the named event types is not parsed: its
    # state waits in the tracker. Positions are tracked only while a sniper is held.
    def _named(self, line: str) -> bool:
        return any(f'"{kind}"' in line for kind in NAMED) or (
            bool(self.snipers) and any(f'"{kind}"' in line for kind in TRACKED)
        )

    def feed(self, path: Path) -> None:
        for line in lines(path):
            if not self._named(line):
                self.state.defer(line)
                continue
            envelope = json.loads(line)
            at = ts(envelope["occurredAt"])
            for event in envelope["events"]:
                self.state.apply(event)
                kind = event.get("type")
                if kind not in ROW_EVENTS:
                    continue
                if kind in WANTED:
                    getattr(self, "_" + kind.replace("-", "_"))(event, at)
                elif kind in REVERSALS:
                    self._revert(event, at)
                if self.snipers and kind in TRACKED:
                    self._track(event, at)

    def _track(self, e: dict, at: float) -> None:
        r, now = self.current, self._clock(at)
        if r is None or now is None or now < 0:
            return
        for game in (e.get("seriesState") or {}).get("games") or []:
            if game.get("id") != r.game_id:
                continue
            for team in game.get("teams") or []:
                for p in team.get("players") or []:
                    weapon, pos = self.snipers.get(p.get("id", "")), p.get("position")
                    key = (r.game_id, r.number, p.get("id", ""), int(now))
                    if weapon and pos and key not in self.sniper_positions:
                        self.sniper_positions[key] = {
                            "game_id": r.game_id,
                            "round": r.number,
                            "t": float(int(now)),
                            "player_id": key[2],
                            "team_id": team["id"],
                            "weapon": weapon,
                            "x": pos["x"],
                            "y": pos["y"],
                        }

    def _revert(self, e: dict, at: float) -> None:
        self.stats["reverted:" + e["type"]] += 1
        eid = e.get("revertedEventId")
        if not eid:
            self.stats["unmatched:" + e["type"]] += 1
            return
        self.reverted.add(eid)
        if e["type"] == "player-!killed-player":
            if holder := self.killed_snipers.pop(eid, None):
                self.snipers[holder[0]] = holder[1]
        elif e["type"] == "game-!started-round":
            self._void_round(eid, at)
        elif e["type"] == "series-!started-game":
            self._void_game(e, eid, at)
        elif e["type"] in VETO_REVERSALS and (veto := self.veto_events.pop(eid, None)):
            self.vetoes.remove(veto)
            for seq, step in enumerate(self.vetoes, 1):
                step["seq"] = seq
        for r in self.rounds.values():
            if r.win_event == eid:
                r.winner, r.win_type, r.win_event = None, None, None

    def _void_round(self, eid: str, at: float) -> None:
        key = next((k for k, r in self.rounds.items() if r.start_event == eid), None)
        if key is None:
            self.stats["unmatched:game-!started-round"] += 1
            return
        self.voids.append((key[0], self.rounds[key].started, at))
        self._drop(lambda game, number: (game, number) == key)
        if self.current is not None and (self.current.game_id, self.current.number) == key:
            self.current = None
            self.snipers = {}

    def _void_game(self, e: dict, eid: str, at: float) -> None:
        game = self.game_starts.get(eid) or (e.get("target") or {}).get("id")
        starts = [r.started for r in self.rounds.values() if r.game_id == game]
        if not game or not starts:
            self.stats["unmatched:series-!started-game"] += 1
            return
        self.voids.append((game, min(starts), at))
        self.stats["check:rolled_back"] += 1
        self._drop(lambda g, _: g == game)
        if self.current is not None and self.current.game_id == game:
            self.current = None
            self.snipers = {}

    def _drop(self, match: Callable[[str, int], bool]) -> None:
        self.rounds = {k: v for k, v in self.rounds.items() if not match(*k)}
        self.start = {k: v for k, v in self.start.items() if not match(*k[:2])}
        self.loadouts = {k: v for k, v in self.loadouts.items() if not match(*k[:2])}
        self.sniper_positions = {
            k: v for k, v in self.sniper_positions.items() if not match(*k[:2])
        }
        self.kills = [r for r in self.kills if not match(r["game_id"], r["round"])]
        self.plants = [r for r in self.plants if not match(r["game_id"], r["round"])]

    def _series_started_game(self, e: dict, _: float) -> None:
        if e.get("id") and (e.get("target") or {}).get("id"):
            self.game_starts[e["id"]] = e["target"]["id"]

    def _veto(self, e: dict, action: str) -> None:
        veto = {
            "series_id": self.series_id,
            "seq": len(self.vetoes) + 1,
            "team_id": e["actor"]["id"] if e["actor"]["type"] == "team" else None,
            "action": action,
            "map": e["target"]["id"],
        }
        self.vetoes.append(veto)
        if eid := e.get("id"):
            self.veto_events[eid] = veto

    def _team_banned_map(self, e: dict, _: float) -> None:
        self._veto(e, "ban")

    def _team_picked_map(self, e: dict, _: float) -> None:
        self._veto(e, "pick")

    def _series_picked_map(self, e: dict, _: float) -> None:
        self._veto(e, "decider")

    def _game_started_round(self, e: dict, at: float) -> None:
        self.game = e["actor"]["id"]
        number = e["actor"]["stateDelta"]["segments"][0]["sequenceNumber"]
        self.current = Round(self.game, number, at, start_event=e.get("id"))
        self.snipers = {}
        self.rounds[self.game, number] = self.current
        game = self.state.game(self.game)  # who already holds what
        for team in (game or {}).get("teams") or []:
            for p in team.get("players") or []:
                items = {i["id"] for i in (p.get("inventory") or {}).get("items", [])}
                self.start[self.game, number, p["id"]] = ("operator" in items, p.get("money"))
        self.stats[f"state:round-start:{'full' if e.get('includesFullState') else 'partial'}"] += 1

    def _round_ended_freezetime(self, e: dict, at: float) -> None:
        r = self.current
        if r is None:
            return
        r.freeze_end = at
        self.stats[f"state:freeze-end:{'full' if e.get('includesFullState') else 'partial'}"] += 1
        game = self.state.game(r.game_id)
        if game is None:
            return
        for team in game.get("teams") or []:
            r.sides[team["id"]] = team.get("side", "")
            for p in team.get("players", []):
                self.team_of[r.game_id, p["id"]] = team["id"]
                items = [i["id"] for i in p.get("inventory", {}).get("items", [])]
                self.loadouts[r.game_id, r.number, p["id"]] = {
                    "game_id": r.game_id,
                    "round": r.number,
                    "player_id": p["id"],
                    "team_id": team["id"],
                    "side": team.get("side", ""),
                    "agent": (p.get("character") or {}).get("id", ""),
                    "loadout": p.get("loadoutValue", 0),
                    "money": p.get("money", 0),
                    "items": ",".join(items),
                    "sniper": sniper(items),
                }
                if held := self.loadouts[r.game_id, r.number, p["id"]]["sniper"]:
                    self.snipers[p["id"]] = held

    def _team_won_round(self, e: dict, _: float) -> None:
        number = e["target"]["state"]["sequenceNumber"]
        r = self.rounds.get((self.game, number)) if self.game else None
        if r is not None:
            r.winner = e["actor"]["id"]
            r.win_type = e["actor"]["state"].get("round", {}).get("winType", "")
            r.win_event = e.get("id")

    def _clock(self, at: float) -> float | None:
        return None if self.current is None else clock(at, self.current.freeze_end)

    def _player_killed_player(self, e: dict, at: float) -> None:
        if self.current is None:
            return
        a, t = e["actor"], e["target"]
        held, eid = self.snipers.pop(t["id"], None), e.get("id")
        if held and eid:
            self.killed_snipers[eid] = (t["id"], held)
        weapons = a["stateDelta"].get("round", {}).get("weaponKills") or {}
        killer = a["state"].get("game", {}).get("position") or {}
        victim = t["state"].get("game", {}).get("position") or {}
        self.kills.append(
            {
                "eid": e.get("id"),
                "game_id": self.current.game_id,
                "round": self.current.number,
                "t": self._clock(at),
                "killer_id": a["id"],
                "killer_team": a["state"].get("teamId"),
                "victim_id": t["id"],
                "victim_team": t["state"].get("teamId"),
                "weapon": next(iter(weapons), None),
                "kx": killer.get("x"),
                "ky": killer.get("y"),
                "vx": victim.get("x"),
                "vy": victim.get("y"),
            }
        )

    def _player_completed_plantBomb(self, e: dict, at: float) -> None:  # noqa: N802 (GRID name)
        if self.current is None:
            return
        pos = e["actor"]["state"].get("game", {}).get("position") or {}
        team = e["actor"]["state"].get("teamId")
        game = self.state.game(self.current.game_id)
        mates = [
            p
            for t in (game or {}).get("teams") or []
            if t.get("id") == team
            for p in t.get("players") or []
        ]
        alive, far = spacing(pos, mates)
        self.plants.append(
            {
                "eid": e.get("id"),
                "attackers_alive": alive,
                "attackers_far": far,
                "game_id": self.current.game_id,
                "round": self.current.number,
                "t": self._clock(at),
                "player_id": e["actor"]["id"],
                "team_id": e["actor"]["state"].get("teamId"),
                "x": pos.get("x"),
                "y": pos.get("y"),
            }
        )

    def _player_used_ability(self, e: dict, at: float) -> None:
        pos = e["actor"]["state"].get("game", {}).get("position") or {}
        self.grid_casts.append(
            {
                "eid": e.get("id"),
                "game_id": self.game,
                "at": at,
                "player_id": e["actor"]["id"],
                "ability": e["target"]["id"],
                "x": pos.get("x"),
                "y": pos.get("y"),
                "precise": False,
                "slot": None,
            }
        )

    # This includes buy-phase casts that the GRID feed misses (`in_grid: false`).
    @staticmethod
    def supplement(path: Path) -> list[dict]:
        casts = []
        for line in lines(path):
            c = json.loads(line)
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
                }
            )
        return casts

    def _kept(self, rows: list[dict], valid_round: set) -> list[dict]:
        return [
            {k: v for k, v in row.items() if k != "eid"}
            for row in rows
            if (row["game_id"], row["round"]) in valid_round and row["eid"] not in self.reverted
        ]

    def _voided(self, cast: dict) -> bool:
        return any(g == cast["game_id"] and a <= cast["at"] <= b for g, a, b in self.voids)

    def _count(self, out: SeriesRows, by_game: dict[str, list[Round]]) -> None:
        stats = out.stats
        stats.update(self.stats)
        stats["state:full"], stats["state:partial"] = self.state.full, self.state.partial
        stats["games:with_rounds"] = len(by_game)
        stats["rounds"] = sum(len(v) for v in by_game.values())
        stats["rounds:no_winner"] = sum(r.winner is None for v in by_game.values() for r in v)
        stats["rounds:voided"] = len(self.voids)
        stats["operator:held"] = sum(lo["sniper"] == "operator" for lo in out.loadouts)
        stats.update(
            f"operator:{lo['op_source']}" for lo in out.loadouts if lo["op_source"] is not None
        )

    def rows(self, casts: list[dict] | None = None) -> SeriesRows:
        out = SeriesRows()
        by_game: dict[str, list[Round]] = {}
        for r in sorted(self.rounds.values(), key=lambda round_: round_.started):
            if r.game_id in self.valid:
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
        out.loadouts = [v for k, v in self.loadouts.items() if k[:2] in valid_round]
        operator_sources(out.loadouts, self.start)
        self._count(out, by_game)
        out.kills = self._kept(self.kills, valid_round)
        out.plants = self._kept(self.plants, valid_round)
        out.vetoes = self.vetoes
        out.sniper_positions = [v for k, v in self.sniper_positions.items() if k[:2] in valid_round]
        for c in self.grid_casts if casts is None else casts:
            game_rounds = by_game.get(c["game_id"])
            if not game_rounds or c["eid"] in self.reverted or self._voided(c):
                continue
            i = round_at([r.started for r in game_rounds], c["at"])
            if i is None:
                continue
            r = game_rounds[i]
            team = self.team_of.get((r.game_id, c["player_id"]))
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
                    "slot": c["slot"],
                }
            )
        return out


def read_series(series_id: str, feed: Path, supplement: Path | None, valid: set[str]) -> SeriesRows:
    reader = FeedReader(series_id, valid)
    reader.feed(feed)
    casts = FeedReader.supplement(supplement) if supplement and supplement.exists() else None
    return reader.rows(casts)
