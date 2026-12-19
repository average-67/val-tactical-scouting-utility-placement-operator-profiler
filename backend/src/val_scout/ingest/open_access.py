# The GRID Open Access series states as a second source, `open_access` in the build tables.
# A state holds per-map and per-round totals only: no positions, casts, kills with places or
# economy, so those tables get no rows from it.

import bisect
import re
from collections import Counter, defaultdict
from compression import zstd
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

import orjson

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator
    from pathlib import Path

type Row = dict[str, Any]
type Tables = dict[str, list[Row]]

SOURCE = "open_access"
SIDES = {"attacker", "defender"}
WIN_TYPE = {"defuseBomb": "bombDefused", "explodeBomb": "bombExploded"}
TEAM_SIZE = 5
ELIMINATED = 5
TABLES = (
    "games",
    "game_team",
    "rosters",
    "comps",
    "rounds",
    "team_round",
    "series_team",
    "vetoes",
    "side_choices",
)


def when(text: str | None) -> datetime | None:
    return datetime.fromisoformat(text) if text else None


def event_parts(name: str) -> tuple[str, str | None]:
    found = re.match(r"^(.*?)\s*\((.*)\)\s*$", name)
    if not found:
        return name.strip(), None
    return found.group(1).strip(), found.group(2).split(":")[0].strip()


def win_type(won: Row, lost: Row) -> str | None:
    kinds = {o["type"] for team in (won, lost) for o in team.get("objectives") or []}
    for kind, name in WIN_TYPE.items():
        if kind in kinds:
            return name
    if (lost.get("deaths") or 0) >= ELIMINATED:
        return "opponentEliminated"
    if won.get("side") == "defender" and "plantBomb" not in kinds:
        return "timeExpired"
    return None


class Catalog:
    def __init__(self, series: dict[str, Row]) -> None:
        self.series = series

    @classmethod
    def read(cls, folder: Path) -> Catalog:
        with zstd.open(folder / "catalog.json.zst", "rb") as f:
            return cls(orjson.loads(f.read())["series"])

    def event(self, series_id: str) -> tuple[str, str | None]:
        name = ((self.series.get(series_id) or {}).get("tournament") or {}).get("name") or ""
        return event_parts(name)

    def scheduled(self, series_id: str) -> datetime | None:
        return when((self.series.get(series_id) or {}).get("startTimeScheduled"))


# Older state versions carry no start: the scheduled time plus an hour per map keeps the order.
def game_start(game: Row, state: Row, scheduled: datetime | None) -> datetime | None:
    if start := when(game.get("startedAt")) or when(state.get("startedAt")):
        return start
    if scheduled is None:
        return None
    return scheduled + timedelta(hours=game.get("sequenceNumber", 1) - 1)


class SeriesReader:
    def __init__(self, catalog: Catalog) -> None:
        self.catalog = catalog

    def read(self, state: Row) -> Tables:
        out: Tables = defaultdict(list)
        sid = state["id"]
        event, stage = self.catalog.event(sid)
        names = {t["id"]: t.get("name") for t in state.get("teams") or []}
        maps_won: Counter = Counter()
        started = None
        for game in state.get("games") or []:
            start = game_start(game, state, self.catalog.scheduled(sid))
            if self._game(out, game, sid, (event, stage, start), maps_won):
                started = started or start
        if not maps_won:
            return out
        self._series(out, sid, names, (event, stage, started), maps_won)
        self._veto(out, state, names)
        return out

    def _game(
        self,
        out: Tables,
        g: Row,
        sid: str,
        where: tuple[str, str | None, datetime | None],
        maps_won: Counter,
    ) -> bool:
        teams = g.get("teams") or []
        rounds = sorted(g.get("segments") or [], key=lambda r: r["sequenceNumber"])
        winners = [t["id"] for t in teams if t.get("won")]
        if not g.get("finished") or len(teams) != 2 or len(winners) != 1 or not rounds:  # noqa: PLR2004
            return False
        gid, number, start = g["id"], g.get("sequenceNumber"), where[2]
        patch = (g.get("titleVersion") or {}).get("name")
        map_name = (g.get("map") or {}).get("name")
        first = {t["id"]: t.get("side") for t in rounds[0].get("teams") or []}
        a, b = teams
        maps_won[winners[0]] += 1
        out["games"].append(
            {
                "series_id": sid,
                "game_id": gid,
                "game_number": number,
                "map": map_name,
                "patch": patch,
                "started_at": start,
                "finished": "True",
                "winner_team_id": winners[0],
                "team1_id": a["id"],
                "team1_name": a.get("name"),
                "team1_side": a.get("side"),
                "team1_score": a.get("score"),
                "team2_id": b["id"],
                "team2_name": b.get("name"),
                "team2_side": b.get("side"),
                "team2_score": b.get("score"),
                "session_valid": "True",
                "event": where[0],
                "stage": where[1],
                "source": SOURCE,
            }
        )
        for me, other in ((a, b), (b, a)):
            out["game_team"].append(
                {
                    "game_id": gid,
                    "series_id": sid,
                    "game_number": number,
                    "map": map_name,
                    "patch": patch,
                    "started_at": start,
                    "event": where[0],
                    "stage": where[1],
                    "team_id": me["id"],
                    "team_name": me.get("name"),
                    "opp_id": other["id"],
                    "opp_name": other.get("name"),
                    "score": me.get("score"),
                    "opp_score": other.get("score"),
                    "won": me["id"] == winners[0],
                    "source": SOURCE,
                }
            )
            self._roster(out, me, (sid, gid, number), first)
        for r in rounds:
            self._round(out, r, gid, map_name, patch)
        return True

    def _roster(self, out: Tables, team: Row, ids: tuple, first: dict[str, str | None]) -> None:
        sid, gid, number = ids
        agents = []
        for p in team.get("players") or []:
            agent = (p.get("character") or {}).get("name")
            agents.append(agent or "")
            out["rosters"].append(
                {
                    "series_id": sid,
                    "game_id": gid,
                    "game_number": str(number),
                    "team_id": team["id"],
                    "team_name": team.get("name"),
                    "side": first.get(team["id"]),
                    "player_id": p["id"],
                    "player_name": p.get("name"),
                    "character_id": (p.get("character") or {}).get("id"),
                    "character_name": agent,
                    "participation_status": p.get("participationStatus"),
                    "source": SOURCE,
                }
            )
        if len(agents) == TEAM_SIZE and all(agents):
            out["comps"].append(
                {
                    "game_id": gid,
                    "team_id": team["id"],
                    "comp": " ".join(sorted(agents)),
                    "source": SOURCE,
                }
            )

    def _round(
        self, out: Tables, r: Row, gid: str, map_name: str | None, patch: str | None
    ) -> None:
        rt = r.get("teams") or []
        if not r.get("finished") or len(rt) != 2:  # noqa: PLR2004
            return
        for t, o in ((rt[0], rt[1]), (rt[1], rt[0])):
            row = {
                "game_id": gid,
                "round": r["sequenceNumber"],
                "team_id": t["id"],
                "side": t.get("side"),
                "won": bool(t.get("won")),
                "win_type": win_type(t, o) if t.get("won") else None,
                "decided": True,
                "source": SOURCE,
            }
            out["rounds"].append(row)
            out["team_round"].append({**row, "map": map_name, "patch": patch, "opp_id": o["id"]})

    def _series(
        self,
        out: Tables,
        sid: str,
        names: dict[str, str | None],
        where: tuple[str, str | None, datetime | None],
        maps_won: Counter,
    ) -> None:
        for team, name in names.items():
            other = next((x for x in names if x != team), None)
            out["series_team"].append(
                {
                    "series_id": sid,
                    "team_id": team,
                    "team_name": name,
                    "opp_id": other,
                    "opp_name": names.get(other),
                    "event": where[0],
                    "stage": where[1],
                    "started_at": where[2],
                    "maps_won": maps_won[team],
                    "maps_lost": sum(maps_won.values()) - maps_won[team],
                    "won": maps_won[team] > maps_won.get(other, 0),
                    "source": SOURCE,
                }
            )

    # A side pick follows each map pick: it belongs to the map before it.
    def _veto(self, out: Tables, state: Row, names: dict[str, str | None]) -> None:
        last_map = None
        for a in sorted(state.get("draftActions") or [], key=lambda a: int(a["sequenceNumber"])):
            seq, team, name = (
                int(a["sequenceNumber"]),
                a["drafter"]["id"],
                a["draftable"].get("name"),
            )
            if name in SIDES:
                out["side_choices"].append(
                    {
                        "series_id": state["id"],
                        "seq": seq,
                        "team_id": team,
                        "side": name,
                        "map": last_map,
                        "source": SOURCE,
                    }
                )
                continue
            action = a["type"] if team in names else "decider"
            last_map = name if action != "ban" else last_map
            out["vetoes"].append(
                {
                    "series_id": state["id"],
                    "seq": seq,
                    "team_id": team if team in names else None,
                    "action": action,
                    "map": name,
                    "source": SOURCE,
                }
            )


class OpenAccessSource:
    def __init__(self, folder: Path) -> None:
        self.folder = folder
        self.catalog = Catalog.read(folder)

    # One state at a time: all of them together do not fit in memory.
    def states(self) -> Iterator[Row]:
        for path in sorted((self.folder / "state").glob("*.json.zst")):
            with zstd.open(path, "rb") as f:
                state = (orjson.loads(f.read()).get("data") or {}).get("seriesState")
            if state and state.get("valid") and state.get("finished"):
                yield state

    # Rows of every series not in `skip`; the rows of the others go to `seen` for the overlap check.
    def read(self, skip: set[str], seen: Callable[[str, Tables], None]) -> Tables:
        reader = SeriesReader(self.catalog)
        out: Tables = {name: [] for name in TABLES}
        for state in self.states():
            rows = reader.read(state)
            if state["id"] in skip:
                seen(state["id"], rows)
                continue
            for name, found in rows.items():
                out[name] += found
        return out


# Older states carry no patch: a game takes the patch of the nearest earlier game that has one.
def fill_patches(tables: Tables, known: list[tuple[datetime, str]]) -> None:
    known = sorted(known)
    starts = [k[0] for k in known]
    patch_of: dict[str, str] = {}
    for g in tables["games"]:
        if g["patch"] is None and g["started_at"] is not None:
            i = bisect.bisect_right(starts, g["started_at"]) - 1
            if i >= 0:
                patch_of[g["game_id"]] = known[i][1]
    for name in ("games", "game_team", "team_round"):
        for row in tables[name]:
            if row["patch"] is None:
                row["patch"] = patch_of.get(row["game_id"])
