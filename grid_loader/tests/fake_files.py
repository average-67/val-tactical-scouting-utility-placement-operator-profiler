import csv
import json
from compression import zstd
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any, NamedTuple

if TYPE_CHECKING:
    from pathlib import Path

type Json = dict[str, Any]

AGENTS = ("Jett", "Omen", "Sova", "Sage", "Killjoy")
MAPS = ("Ascent", "Bind", "Haven")
ORB_TAKER, KILLER, HELPER, HEALER, PLANTER = range(5)
VICTIM, FALLEN = 1, 2
ROUNDS = 3
LIVE, DECIDED, ENDED, LONG = 30, 90, 97, 110
DAMAGE = 150
GUN, PISTOL, SPIKE = "vandal", "ghost", "spike"
POINTS = 7


@dataclass(frozen=True)
class FakeTeam:
    grid_id: str
    name: str

    def players(self) -> list[tuple[str, str]]:
        return [(f"{self.grid_id}-{i}", f"{self.name}{i}") for i in range(5)]


class Side(NamedTuple):
    colour: str
    name: str
    team: FakeTeam


class Done(NamedTuple):
    is_winner: bool
    has_attacked: bool

    def numbers(self, i: int) -> Json:
        killed = int(self.is_winner and i == KILLER)
        helped = int(self.is_winner and i == HELPER)
        died = int(not self.is_winner and i in (VICTIM, FALLEN))
        return {
            "kills": killed,
            "deaths": died,
            "killAssistsGiven": helped,
            "headshots": killed,
            "damageDealt": killed * DAMAGE,
            "damageTaken": DAMAGE * (not self.is_winner and i == VICTIM),
        }

    def objectives(self, i: int) -> list[str]:
        done = ["captureUltimateOrb"] if self.is_winner and i == ORB_TAKER else []
        has_planted = self.is_winner and self.has_attacked and i == PLANTER
        return done + ["plantBomb"] * has_planted


@dataclass(frozen=True)
class FakeMatch:
    grid_id: str
    blue: FakeTeam
    red: FakeTeam
    starts_at: datetime
    event: str = "VCT Americas - Stage 1 2026"
    stage: str = "Regular Season"
    group: str = "Week 1"
    winners: tuple[str, ...] = ("blue", "blue")
    is_valid: bool = True
    is_finished: bool = True
    patch: str | None = "12.1.0"
    map: str | None = None
    updated_at: datetime | None = None

    def game_id(self, number: int) -> str:
        return f"{self.grid_id}-game-{number}"

    def sides(self) -> tuple[Side, Side]:
        return Side("blue", "attacker", self.blue), Side("red", "defender", self.red)

    def map_of(self, number: int) -> str:
        return self.map or MAPS[number - 1]

    def round_winners(self, number: int) -> list[str]:
        winner = self.winners[number - 1]
        return [winner, "red" if winner == "blue" else "blue", winner]

    def started_at(self, number: int) -> datetime:
        return self.starts_at + timedelta(hours=number)

    def listed(self) -> Json:
        return {
            "id": self.grid_id,
            "startTimeScheduled": _iso(self.starts_at),
            "updatedAt": _iso(self.updated_at or self.starts_at + timedelta(hours=5)),
            "format": {"name": "best-of-3"},
            "tournament": {"name": f"{self.event} ({self.stage}: {self.group})"},
            "teams": [
                {"baseInfo": {"id": s.team.grid_id, "name": s.team.name}} for s in self.sides()
            ],
        }

    def state(self) -> Json:
        return {
            "id": self.grid_id,
            "valid": self.is_valid,
            "finished": self.is_finished,
            "format": "best-of-3",
            "startedAt": _iso(self.starts_at),
            "draftActions": self._vetoes(),
            "teams": [
                {
                    "id": s.team.grid_id,
                    "name": s.team.name,
                    "score": self.winners.count(s.colour),
                }
                for s in self.sides()
            ],
            "games": [self._final_game(number) for number in range(1, len(self.winners) + 1)],
        }

    def _vetoes(self) -> list[Json]:
        drafters = [(self.blue.grid_id, "pick"), (self.red.grid_id, "pick"), (self.grid_id, "pick")]
        return [
            {
                "sequenceNumber": str(number),
                "type": kind,
                "drafter": {"id": drafter},
                "draftable": {"name": name.lower()},
            }
            for number, ((drafter, kind), name) in enumerate(zip(drafters, MAPS, strict=True), 1)
        ]

    def _final_game(self, number: int) -> Json:
        winners = self.round_winners(number)
        return {
            "id": self.game_id(number),
            "sequenceNumber": number,
            "finished": self.is_finished,
            "startedAt": _iso(self.started_at(number)),
            "map": {"name": self.map_of(number).lower()},
            "titleVersion": {"name": self.patch} if self.patch else None,
            "teams": [
                self._final_team(side, winners, is_winner=side.colour == winners[0])
                | {"score": winners.count(side.colour)}
                for side in self.sides()
            ],
            "segments": [
                {
                    "id": f"round-{i}",
                    "type": "round",
                    "sequenceNumber": i,
                    "finished": True,
                    "teams": [
                        self._final_team(side, [winner], is_winner=side.colour == winner)
                        for side in self.sides()
                    ],
                }
                for i, winner in enumerate(winners, 1)
            ],
        }

    def _final_team(self, side: Side, winners: list[str], *, is_winner: bool) -> Json:
        done = [Done(side.colour == winner, side.name == "attacker") for winner in winners]
        players = [
            self._final_player(side, i, done, is_segment=len(winners) == 1) for i in range(5)
        ]
        return {
            "id": side.team.grid_id,
            "name": side.team.name,
            "side": side.name,
            "won": is_winner,
            "kills": sum(p["kills"] for p in players),
            "deaths": sum(p["deaths"] for p in players),
            "objectives": _counted(
                [name for d in done for i in range(5) for name in d.objectives(i)]
            ),
            "players": players,
        }

    def _final_player(self, side: Side, i: int, done: list[Done], *, is_segment: bool) -> Json:
        pid, name = side.team.players()[i]
        numbers = [d.numbers(i) for d in done]
        total = {key: sum(n[key] for n in numbers) for key in numbers[0]}
        helpers = [
            {"playerId": f"{side.team.grid_id}-{HELPER}", "killAssistsReceived": total["kills"]}
        ]
        player: Json = total | {
            "id": pid,
            "name": name,
            "weaponKills": [{"weaponName": GUN, "count": total["kills"]}] * bool(total["kills"]),
            "objectives": _counted([name for d in done for name in d.objectives(i)]),
        }
        if is_segment:
            return player | {
                "alive": not total["deaths"],
                "firstKill": bool(total["kills"]),
            }
        return player | {
            "character": {"name": AGENTS[i]},
            "participationStatus": "active",
            "killAssistsReceivedFromPlayer": helpers * bool(total["kills"]),
        }


@dataclass
class FakeFeed:
    match: FakeMatch
    lines: list[Json] = field(default_factory=list)

    def write(self) -> list[Json]:
        for (kind, actor), name in zip(
            (
                ("team-picked-map", {"type": "team", "id": self.match.blue.grid_id}),
                ("team-picked-map", {"type": "team", "id": self.match.red.grid_id}),
                ("series-picked-map", {"type": "series", "id": self.match.grid_id}),
            ),
            MAPS,
            strict=True,
        ):
            target = {"type": "map", "id": name.lower()}
            self._add(self.match.starts_at, kind, actor, target)
        for number, _ in enumerate(self.match.winners, 1):
            self.game(number)
        at = self.match.starts_at + timedelta(hours=5)
        self._add(at, "tournament-ended-series", state=self.match.state())
        return self.lines

    def game(self, number: int) -> None:
        started = self.match.started_at(number)
        game = {"type": "game", "id": self.match.game_id(number)}
        self._add(started, "series-started-game", {}, game)
        for i, winner in enumerate(self.match.round_winners(number)):
            at = started + timedelta(seconds=10 + i * LONG)
            self._round(at, game, i + 1, winner)

    def _round(self, start: datetime, game: Json, number: int, winner: str) -> None:
        def add(after: float, kind: str, who: Json, target: Json | None = None) -> None:
            self._add(start + timedelta(seconds=after), kind, who, target)

        def everyone(after: float, kind: str, **more: Any) -> None:
            state = self._state(game["id"], after)
            self._add(start + timedelta(seconds=after), kind, game | more, state=state)

        blue, red = self.match.sides()
        won, lost = (blue, red) if winner == "blue" else (red, blue)
        killer, victim = self._player(won, KILLER), self._player(lost, VICTIM)
        everyone(0, "game-started-round", stateDelta={"segments": [{"sequenceNumber": number}]})
        if number == ROUNDS:
            add(1, "freezetime-started-timeout", game)
            add(20, "freezetime-ended-timeout", game)
        everyone(LIVE, "round-ended-freezetime")
        for t in range(LIVE + 5, DECIDED, 5):
            everyone(t, "grid-sampled-game")
        shot = _shot(killer)
        add(35, "player-completed-captureUltimateOrb", self._player(won, ORB_TAKER), {"id": "orb"})
        add(40, "player-damaged-player", shot, victim)
        add(40, "player-killed-player", shot, victim)
        fallen = self._player(lost, FALLEN)
        add(42, "player-selfkilled-player", fallen, fallen)
        add(45, "player-revived-player", self._player(lost, HEALER), victim)
        if winner == "blue":
            add(50, "player-completed-plantBomb", self._player(won, PLANTER), {"id": "plantBomb"})
        win_type = "bombExploded" if winner == "blue" else "opponentEliminated"
        actor = {"type": "team", "id": won.team.grid_id, "state": {"round": {"winType": win_type}}}
        add(DECIDED, "team-won-round", actor, {"state": {"sequenceNumber": number}})
        everyone(ENDED, "game-ended-round")

    def _player(self, side: Side, i: int) -> Json:
        state = {"teamId": side.team.grid_id, "game": {"position": _place(side, i)}}
        return {"type": "player", "id": f"{side.team.grid_id}-{i}", "state": state}

    def _state(self, game: str, t: float) -> Json:
        teams = [
            {
                "id": side.team.grid_id,
                "side": side.name,
                "players": [self._held(side, i, t) for i in range(5)],
            }
            for side in self.match.sides()
        ]
        return {"id": self.match.grid_id, "games": [{"id": game, "teams": teams}]}

    def _held(self, side: Side, i: int, t: float) -> Json:
        items = [PISTOL] if t < LIVE else [GUN, PISTOL, "heavyshield"]
        has_thrown = i == ORB_TAKER and t >= ENDED
        return {
            "id": f"{side.team.grid_id}-{i}",
            "alive": True,
            "position": _place(side, i),
            "money": 4000 if t < LIVE else 100,
            "loadoutValue": 200 if t < LIVE else 4400,
            "inventory": {"items": [{"id": item} for item in items]},
            "ultimatePoints": 0 if has_thrown else POINTS,
            "abilities": [{"id": "tailwind", "charges": 1}] if i == ORB_TAKER else [],
        }

    def _add(
        self,
        at: datetime,
        kind: str,
        actor: Json | None = None,
        target: Json | None = None,
        state: Json | None = None,
    ) -> None:
        event: Json = {"id": f"event-{len(self.lines)}", "type": kind}
        event |= {"actor": actor or {}, "target": target or {}}
        if state:
            event["seriesState"] = state
        self.lines.append({"occurredAt": _iso(at), "events": [event]})


SOLD, SET_UP, THROWN, RESET = (5, "updraft"), (20, "trapwire"), (33, "updraft"), (99, "updraft")


def casts(match: FakeMatch) -> list[Json]:
    return [
        {
            "grid_event_id": None if after > ENDED else f"cast-{number}-{i}-{after}",
            "in_grid": after <= ENDED,
            "game_id": match.game_id(number),
            "occurred_at": _iso(
                match.started_at(number) + timedelta(seconds=10 + after + i * LONG)
            ),
            "player_id": f"{match.blue.grid_id}-{ORB_TAKER}",
            "ability": ability,
            "quality": "interpolated",
            "interpolated": {
                "position": _place(match.sides()[0], ORB_TAKER),
                "view": {"x": 0, "y": 1, "z": 0},
            },
        }
        for number, _ in enumerate(match.winners, 1)
        for i in range(ROUNDS)
        for after, ability in (SOLD, SET_UP, THROWN, RESET)
    ]


def write_hackathon(folder: Path, matches: list[FakeMatch]) -> None:
    (folder / "meta").mkdir(parents=True, exist_ok=True)
    (folder / "val").mkdir(exist_ok=True)
    games = [(m, i) for m in matches for i in range(1, len(m.winners) + 1)]
    names = {(m.event, m.stage, m.group) for m in matches}
    _csv(folder / "val/series.csv", [_match_line(m) for m in matches])
    _csv(folder / "meta/games.csv", [_game_line(m, number) for m, number in games])
    _csv(
        folder / "meta/rosters.csv",
        [
            {
                "title": "val",
                "game_id": m.game_id(number),
                "team_id": side.team.grid_id,
                "player_id": pid,
                "player_name": name,
                "character_name": agent,
                "participation_status": "active",
            }
            for m, number in games
            for side in m.sides()
            for (pid, name), agent in zip(side.team.players(), AGENTS, strict=True)
        ],
    )
    _csv(
        folder / "meta/tournaments.csv",
        [
            {"title": "val", "tournament_name": f"{event} ({stage}: {group})"}
            for event, stage, group in sorted(names)
        ],
    )
    for match in matches:
        write_lines(folder / _match_line(match)["file"], FakeFeed(match).write())
        write_lines(folder / _match_line(match)["ability_supplement"], casts(match))


def write_open_access(folder: Path, matches: list[FakeMatch], listed_at: datetime) -> None:
    (folder / "val/state").mkdir(parents=True, exist_ok=True)
    (folder / "val/schema").mkdir(exist_ok=True)
    (folder / "val/schema/state-v1.abc.selection").write_text("id finished")
    (folder / "val/sync.json").write_text(json.dumps({"listed_at": listed_at.isoformat()}))
    listed = {"series": {m.grid_id: m.listed() for m in matches}}
    write_lines(folder / "val/catalog.json.zst", [listed])
    for match in matches:
        if match.starts_at < listed_at:
            answer = {"data": {"seriesState": match.state()}}
            write_lines(folder / f"val/state/{match.grid_id}.json.zst", [answer])


def write_lines(path: Path, lines: list[Json]) -> None:
    with zstd.open(path, "wt", encoding="utf-8") as out:
        out.writelines(json.dumps(line, separators=(",", ":")) + "\n" for line in lines)


def day(month: int, number: int, year: int = 2026) -> datetime:
    return datetime(year, month, number, 12, tzinfo=UTC)


def _match_line(match: FakeMatch) -> Json:
    return {
        "series_id": match.grid_id,
        "event": match.event,
        "stage": match.stage,
        "scheduled_start": _iso(match.starts_at),
        "file": f"val/events_{match.grid_id}_grid.jsonl.zst",
        "ability_supplement": f"val/casts_{match.grid_id}.jsonl.zst",
    }


def _game_line(match: FakeMatch, number: int) -> Json:
    winners = match.round_winners(number)
    line: Json = {
        "title": "val",
        "series_id": match.grid_id,
        "game_id": match.game_id(number),
        "game_number": number,
        "map": match.map_of(number).lower(),
        "patch": ".".join((match.patch or "").split(".")[:2]),
        "started_at": _iso(match.started_at(number)),
        "session_valid": match.is_valid,
    }
    for place, side in zip(("team1", "team2"), match.sides(), strict=True):
        line |= {
            f"{place}_id": side.team.grid_id,
            f"{place}_name": side.team.name,
            f"{place}_side": side.name,
            f"{place}_score": winners.count(side.colour),
        }
        if side.colour == winners[0]:
            line["winner_team_id"] = side.team.grid_id
    return line


def _shot(killer: Json) -> Json:
    def amount(key: str, name: str) -> Json:
        kinds = [{"type": "enemyDamage", "damageAmount": DAMAGE}]
        return {key: {"name": name}, "damageTypes": kinds}

    dealt = {
        "damageDealtSources": [amount("source", GUN)],
        "damageDealtTargets": [amount("target", "head")],
    }
    helpers = [{"playerId": f"{killer['state']['teamId']}-{HELPER}"}]
    change = {
        "round": {"weaponKills": {GUN: 1}},
        "game": {"killAssistsReceivedFromPlayer": helpers},
    }
    return killer | {"state": killer["state"] | {"round": dealt}, "stateDelta": change}


def _place(side: Side, i: int) -> Json:
    return {"x": 1000 * (side.colour == "red") + 100 * i, "y": -3000}


def _counted(names: list[str]) -> list[Json]:
    return [{"type": name, "completionCount": names.count(name)} for name in dict.fromkeys(names)]


def _csv(path: Path, rows: list[Json]) -> None:
    with path.open("w", newline="", encoding="utf-8") as out:
        writer = csv.DictWriter(out, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def _iso(at: datetime) -> str:
    return at.strftime("%Y-%m-%dT%H:%M:%SZ")
