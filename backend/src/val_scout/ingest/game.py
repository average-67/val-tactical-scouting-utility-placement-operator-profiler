# Only lines with events needed for scouting are parsed (see `FeedReader.feed`).


import json
import re
from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.rules import TIME_WINDOWS
from val_scout.ingest.damage import DamageReader
from val_scout.ingest.events import OBJECTIVE_EVENTS, objective_row
from val_scout.ingest.metrics import clock, sniper, spacing, unused, without_ultimate
from val_scout.ingest.rows import Round, SeriesRows, read_casts, series_rows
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
    "team-completed-plantBomb",
    "player-used-ability",
    "team-banned-map",
    "team-picked-map",
    "series-picked-map",
    "series-started-game",
    "player-damaged-player",
    "game-set-gameClock",
    "game-ended-round",
    "freezetime-started-timeout",
    "freezetime-ended-timeout",
)
# a `!` before the action reverses an earlier event, named by `revertedEventId`
VETO_REVERSALS = ("team-!banned-map", "team-!picked-map", "series-!picked-map")
REVERSALS = (
    "player-!used-ability",
    "player-!killed-player",
    "player-!completed-plantBomb",
    "team-!completed-plantBomb",
    "team-!won-round",
    "game-!started-round",
    "series-!started-game",
    "player-!damaged-player",
    "game-!set-gameClock",
    *(kind.replace("player-", "player-!", 1) for kind in OBJECTIVE_EVENTS),
    *VETO_REVERSALS,
)
# read only for the player positions in their state
TRACKED = ("player-damaged-player", "game-set-gameClock")
NAMED = (*WANTED, *OBJECTIVE_EVENTS, *REVERSALS)
ROW_EVENTS = frozenset((*NAMED, *TRACKED))
NAMED_LINE = re.compile('"(?:' + "|".join(map(re.escape, NAMED)) + ')"')
TRACKED_LINE = re.compile('"(?:' + "|".join(map(re.escape, TRACKED)) + ')"')
SAMPLE_AT = tuple(end for _, end in TIME_WINDOWS)  # s after the buy phase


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
        self.ult_points: dict[str, int] = {}
        self.kills: list[dict] = []
        self.plants: list[dict] = []
        self.grid_casts: list[dict] = []
        self.team_of: dict[tuple[str, str], str] = {}  # (game, player) -> team
        self.snipers: dict[str, str] = {}
        self.killed_snipers: dict[str, tuple[str, str]] = {}
        self.sniper_positions: dict[tuple[str, int, str, int], dict] = {}
        self.attacker_positions: dict[
            tuple[str, int, str, int], dict
        ] = {}  # key ends in the window
        self.defender_positions: dict[tuple[str, int, str, int], dict] = {}
        self.damage = DamageReader()
        self.extra: dict[str, list[dict]] = {
            name: []
            for name in (
                "damage_events",
                "orb_captures",
                "defuses",
                "spike_events",
                "round_clock",
                "timeouts",
            )
        }
        self.timeout_started: float | None = None
        self.vetoes: list[dict] = []
        self.veto_events: dict[str, dict] = {}
        self.reverted: set[str] = set()  # event IDs undone by a later `!` event
        self.state = StateTracker()
        self.game_starts: dict[str, str] = {}
        self.voids: list[tuple[str, float, float]] = []  # (game, from, to): time of undone play
        self.stats: Counter = Counter()

    # Every event updates state; a line with none of the named event types is not parsed: its
    # state waits in the tracker. Positions are tracked only while a sniper is held.
    def _named(self, line: str) -> bool:
        return bool(NAMED_LINE.search(line)) or (
            bool(self.snipers) and bool(TRACKED_LINE.search(line))
        )

    def feed(self, path: Path) -> None:
        for line in lines(path):
            due = self._due(line)
            if not self._named(line) and self.state.defer(line):
                if due is not None:
                    self._sample(due)
                continue
            envelope = json.loads(line)
            at = ts(envelope["occurredAt"])
            for event in envelope["events"]:
                self.state.apply(event)
                if event.get("type") in ROW_EVENTS:
                    self._row_event(event, at)
            if due is not None:
                self._sample(due)

    def _row_event(self, event: dict, at: float) -> None:
        kind = event["type"]
        if kind in WANTED:
            getattr(self, "_" + kind.replace("-", "_"))(event, at)
        elif kind in OBJECTIVE_EVENTS:
            self._objective(event, at)
        elif kind in REVERSALS:
            self._revert(event, at)
        if self.snipers and kind in TRACKED:
            self._track(event, at)

    # The time of a line, once the round's next window end has passed: the attackers are then read
    # from the state as of this line (the first of the second), so a position is never from later.
    def _due(self, line: str) -> float | None:
        r = self.current
        if r is None or r.freeze_end is None or r.sampled >= len(SAMPLE_AT):
            return None
        start = line.find('"occurredAt":"')
        if start < 0:
            return None
        start += 14
        at = ts(line[start : line.index('"', start)])
        return at if at - r.freeze_end >= SAMPLE_AT[r.sampled] else None

    def _sample(self, at: float) -> None:
        r = self.current
        if r is None or r.sampled >= len(SAMPLE_AT):
            return
        now = self._clock(at)
        # the line may have started the next round: its state is not this round's
        if now is None or now < SAMPLE_AT[r.sampled]:
            return
        game = self.state.game(r.game_id)
        if game is None:
            return
        end = SAMPLE_AT[r.sampled]
        r.sampled += 1
        held = {"attacker": self.attacker_positions, "defender": self.defender_positions}
        for team in game.get("teams") or []:
            found = held.get(r.sides.get(team.get("id"), ""))
            if found is None:
                continue
            for p in team.get("players") or []:
                pos = p.get("position")
                if pos:
                    found[r.game_id, r.number, p["id"], end] = {
                        "game_id": r.game_id,
                        "round": r.number,
                        "t": now,
                        "window_end": end,
                        "player_id": p["id"],
                        "team_id": team["id"],
                        "alive": p.get("alive"),
                        "x": pos["x"],
                        "y": pos["y"],
                    }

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
        self.damage.revert(eid)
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
        self.attacker_positions = {
            k: v for k, v in self.attacker_positions.items() if not match(*k[:2])
        }
        self.defender_positions = {
            k: v for k, v in self.defender_positions.items() if not match(*k[:2])
        }
        self.extra = {
            name: [r for r in rows if not match(r["game_id"], r["round"])]
            for name, rows in self.extra.items()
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
        before, self.game = self.current, e["actor"]["id"]
        number = e["actor"]["stateDelta"]["segments"][0]["sequenceNumber"]
        self.current = Round(self.game, number, at, start_event=e.get("id"))
        self.snipers = {}
        self.rounds[self.game, number] = self.current
        game = self.state.game(self.game)
        for team in (game or {}).get("teams") or []:
            same_side = before is not None and before.sides.get(team["id"]) == team.get("side")
            for p in team.get("players") or []:
                items = {i["id"] for i in (p.get("inventory") or {}).get("items", [])}
                self.start[self.game, number, p["id"]] = ("operator" in items, p.get("money"))
                held = self.loadouts.get((self.game, number - 1, p["id"]))
                if same_side and held and self._points_fell(p):
                    held |= {"ult": True, "unused": without_ultimate(held.get("unused") or "")}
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
                self.ult_points[p["id"]] = p.get("ultimatePoints") or 0
                if held := self.loadouts[r.game_id, r.number, p["id"]]["sniper"]:
                    self.snipers[p["id"]] = held

    def _team_won_round(self, e: dict, at: float) -> None:
        number = e["target"]["state"]["sequenceNumber"]
        r = self.rounds.get((self.game, number)) if self.game else None
        if r is not None:
            r.winner = e["actor"]["id"]
            r.win_type = e["actor"]["state"].get("round", {}).get("winType", "")
            r.win_event = e.get("id")
            r.won_at = at

    def _game_ended_round(self, _: dict, at: float) -> None:
        r = self.current
        if r is None:
            return
        r.ended_at = at
        for team in (self.state.game(r.game_id) or {}).get("teams") or []:
            for p in team.get("players") or []:
                if held := self.loadouts.get((r.game_id, r.number, p["id"])):
                    held["unused"] = unused(p.get("abilities") or [])
                    held["ult"] = self._points_fell(p)
                    self.ult_points[p["id"]] = p.get("ultimatePoints") or 0

    def _points_fell(self, p: dict) -> bool:
        return (p.get("ultimatePoints") or 0) < self.ult_points.get(p["id"], 0)

    def _game_set_gameClock(self, e: dict, at: float) -> None:  # noqa: N802 (GRID name)
        seconds = (e["actor"].get("stateDelta") or {}).get("clock", {}).get("currentSeconds")
        if self.current is not None and seconds is not None:
            self.extra["round_clock"].append(
                {
                    "eid": e.get("id"),
                    "game_id": self.current.game_id,
                    "round": self.current.number,
                    "at": at,
                    "seconds": seconds,
                }
            )

    def _freezetime_started_timeout(self, _: dict, at: float) -> None:
        self.timeout_started = at

    def _freezetime_ended_timeout(self, e: dict, at: float) -> None:
        if self.current is not None and self.timeout_started is not None:
            self.extra["timeouts"].append(
                {
                    "eid": e.get("id"),
                    "game_id": self.current.game_id,
                    "round": self.current.number,
                    "at": self.timeout_started,
                    "seconds": round(at - self.timeout_started, 2),
                }
            )
        self.timeout_started = None

    def _player_damaged_player(self, e: dict, at: float) -> None:
        if self.current is not None and "actor" in e:
            found = self.damage.read(e, at, self.current.game_id, self.current.number)
            self.extra["damage_events"] += found

    def _objective(self, e: dict, at: float) -> None:
        if self.current is None:
            return
        found = objective_row(e, at, self.current.game_id, self.current.number)
        if found is not None:
            self.extra[found[0]].append(found[1])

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
        self._plant(
            e,
            at,
            self.current,
            {
                "attackers_alive": alive,
                "attackers_far": far,
                "player_id": e["actor"]["id"],
                "team_id": team,
                "x": pos.get("x"),
                "y": pos.get("y"),
            },
        )

    # a plant the feed credits to the team alone, never beside a player's: no planter, no place
    def _team_completed_plantBomb(self, e: dict, at: float) -> None:  # noqa: N802 (GRID name)
        if self.current is not None:
            planter = dict.fromkeys(("attackers_alive", "attackers_far", "player_id", "x", "y"))
            self._plant(e, at, self.current, {**planter, "team_id": e["actor"]["id"]})

    def _plant(self, e: dict, at: float, r: Round, who: dict) -> None:
        self.plants.append(
            {
                "eid": e.get("id"),
                "game_id": r.game_id,
                "round": r.number,
                "t": self._clock(at),
                **who,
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


def read_series(series_id: str, feed: Path, supplement: Path | None, valid: set[str]) -> SeriesRows:
    reader = FeedReader(series_id, valid)
    reader.feed(feed)
    casts = read_casts(supplement) if supplement and supplement.exists() else None
    return series_rows(reader, casts)
