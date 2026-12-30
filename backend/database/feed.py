"""Reads the whole feed of every starter match: where each player was, who helped with each kill, Baron buffs.

    python feed.py

Only new or changed files are read. Result: work/feed.duckdb, only on this computer.
Open Access has no feed, so its games have none of this.
"""

import json, re, subprocess
from bisect import bisect_right
from collections import defaultdict
from datetime import datetime

from finals import read_files

VERSION = 3  # raise after a change below: every file is read again
STEP = 2  # seconds between two places of a player
GAP = 10  # seconds: without a reading for longer, the place is not known
TABLES = {
    # part = the round; xs and ys hold one place every STEP seconds, empty when dead or not known
    "movement": "sid varchar, game varchar, part smallint, player varchar, team varchar, xs varchar, ys varchar",
    "kills": "sid varchar, game varchar, round smallint, t double, victim varchar, helpers varchar, respawn smallint",
    "buffs": "sid varchar, game varchar, player varchar, name varchar, t double, until double",
    # deaths that are not a kill by an enemy, and coming back in the same round; `by` = who did it, when it was another player
    "life": "sid varchar, game varchar, round smallint, t double, player varchar, by_player varchar, kind varchar",
    # what each player still had when the buy phase began
    "round_start": "sid varchar, game varchar, round smallint, player varchar, credits int, items varchar",
}
LIFE = {
    "player-selfkilled-player": "own death",
    "player-teamkilled-player": "team kill",
    "player-revived-player": "revived",
    "player-selfrevived-player": "self revived",
    "team-killed-player": "executed",
}


class Track:
    """The readings of one player: places, and when the player died or came back."""

    def __init__(self) -> None:
        self.t, self.at, self.life = [], [], [(-1e9, True)]

    def place(self, t: float, x: float, y: float) -> None:
        if self.t and t <= self.t[-1]:
            if t == self.t[-1]:
                self.at[-1] = (x, y)
            return
        self.t.append(t)
        self.at.append((x, y))

    def alive(self, t: float, yes: bool) -> None:
        if self.life[-1][1] != yes:
            self.life.append((t, yes))

    def when(self, t: float, fast: float) -> tuple[float, float] | None:
        """The place at one moment, on the line between the readings around it. A jump (recall, teleport) is not a line."""
        if not self.life[bisect_right(self.life, (t, True)) - 1][1]:
            return None
        i = bisect_right(self.t, t)
        before, after = i - 1 if i else None, i if i < len(self.t) else None
        if before is not None and after is not None:
            t0, t1, (x0, y0), (x1, y1) = (
                self.t[before],
                self.t[after],
                self.at[before],
                self.at[after],
            )
            if t1 - t0 <= GAP:
                if ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5 > fast * (t1 - t0) + fast / 2:
                    return (x0, y0) if t - t0 <= t1 - t else (x1, y1)
                w = (t - t0) / (t1 - t0)
                return x0 + (x1 - x0) * w, y0 + (y1 - y0) * w
        if before is not None and t - self.t[before] <= GAP / 2:
            return self.at[before]
        if after is not None and self.t[after] - t <= GAP / 2:
            return self.at[after]
        return None


def lists(places: list, move=lambda x, y: (round(x), round(y))) -> tuple[str, str] | None:
    while places and places[-1] is None:
        places.pop()
    if not places:
        return None
    got = [p and move(*p) for p in places]
    return tuple(
        "[" + ",".join("NULL" if p is None else str(p[i]) for p in got) + "]" for i in (0, 1)
    )


def lines(path: str):
    p = subprocess.Popen(["zstd", "-dcq", path], stdout=subprocess.PIPE, text=True)
    yield from p.stdout
    if p.wait() != 0:
        raise RuntimeError(f"cannot read {path}")


def helpers(e: dict) -> str:
    got = (e["actor"].get("stateDelta") or {}).get("game") or {}
    return ",".join(h["playerId"] for h in got.get("killAssistsReceivedFromPlayer") or [])


def at_start(e: dict) -> list[tuple]:
    game = next(g for g in e["seriesState"]["games"] if g["id"] == e["actor"]["id"])
    return [
        (
            p["id"],
            p.get("money"),
            ",".join(i["id"] for i in (p.get("inventory") or {}).get("items") or []),
        )
        for t in game["teams"]
        for p in t.get("players") or []
    ]


def read_state(game: dict, tracks: dict, team_of: dict, t: float) -> None:
    for team in game.get("teams") or []:
        for p in team.get("players") or []:
            pid = p["id"]
            team_of[pid] = team["id"]
            if "alive" in p:
                tracks[pid].alive(t, bool(p["alive"]))
            if q := p.get("position"):
                tracks[pid].place(t, q["x"], q["y"])


NAMED = re.compile(
    r'"alive":|"(?:game-!?started-round|round-ended-freezetime|team-won-round|series-!started-game)"'
)
TIME = '"occurredAt":"'


def rows(job: tuple[str, str]) -> tuple:
    sid, path = job
    tracks, team_of, open_, kills, life = (
        defaultdict(Track),
        {},
        None,
        [],
        [],
    )  # of the round being played
    rounds, began, last = {}, {}, 0.0

    def close() -> None:
        if open_ is None or open_["zero"] is None:
            return
        end, step = open_["won"] or last, STEP
        out = []
        for pid, track in tracks.items():
            shift = open_["zero"]
            got = lists(
                [
                    track.when(shift + i * step, 1200)
                    for i in range(int(max(end - shift, 0) // step) + 1)
                ]
            )
            if got:
                out.append((sid, open_["game"], open_["n"], pid, team_of[pid], *got))
        rounds[open_["game"], open_["n"]] = (
            out,
            [
                (sid, open_["game"], open_["n"], round(t - open_["zero"], 2), v, h, None)
                for t, v, h in kills
            ],
            [(sid, open_["game"], open_["n"], round(t - open_["zero"], 2), *x) for t, *x in life],
            [(sid, open_["game"], open_["n"], *x) for x in open_["start"]],
        )

    for line in lines(path):
        i = line.find(TIME) + len(TIME)
        now = datetime.fromisoformat(line[i : line.index('"', i)]).timestamp()
        if now - last < 0.4 and not NAMED.search(line):
            continue
        last = now
        for e in json.loads(line)["events"]:
            kind = e["type"]
            if kind == "game-started-round":
                close()
                tracks, team_of, kills, life = defaultdict(Track), {}, [], []
                open_ = {
                    "game": e["actor"]["id"],
                    "n": e["actor"]["stateDelta"]["segments"][0]["sequenceNumber"],
                    "zero": None,
                    "won": None,
                    "start": at_start(e),
                }
                began[e["id"]] = open_["game"], open_["n"]
            elif kind == "game-!started-round":
                key = began.get(e.get("revertedEventId"))
                rounds.pop(key, None)
                if open_ and (open_["game"], open_["n"]) == key:
                    open_ = None
            elif kind == "series-!started-game":
                gone = e["target"]["id"]
                rounds = {k: v for k, v in rounds.items() if k[0] != gone}
                if open_ and open_["game"] == gone:
                    open_ = None
            if open_ is None:
                continue
            for g in (e.get("seriesState") or {}).get("games") or []:
                if g["id"] == open_["game"] and (open_["won"] is None or now <= open_["won"]):
                    read_state(g, tracks, team_of, now)
            if kind == "round-ended-freezetime":
                open_["zero"] = now
            elif kind == "team-won-round":
                open_["won"] = now
            elif kind == "player-killed-player":
                kills.append((now, e["target"]["id"], helpers(e)))
            elif kind in LIFE:
                by = e["actor"]["id"]
                life.append(
                    (now, e["target"]["id"], by if by != e["target"]["id"] else None, LIFE[kind])
                )
    close()
    return (
        sid,
        None,
        [m for r in rounds.values() for m in r[0]],
        [k for r in rounds.values() for k in r[1]],
        [],
        [x for r in rounds.values() for x in r[2]],
        [x for r in rounds.values() for x in r[3]],
    )


if __name__ == "__main__":
    read_files("feed", VERSION, TABLES, rows, starter_only=True, workers=5)
