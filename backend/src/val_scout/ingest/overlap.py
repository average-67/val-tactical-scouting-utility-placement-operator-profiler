# Series in both sources: what the Open Access state says against what the starter feed says.

from collections import Counter
from typing import Any

type Row = dict[str, Any]
type Tables = dict[str, list[Row]]

GAME_FIELDS = (
    "map",
    "patch",
    "winner_team_id",
    "team1_id",
    "team2_id",
    "team1_side",
    "team2_side",
    "team1_score",
    "team2_score",
    "event",
    "stage",
)
VETO_FIELDS = ("seq", "team_id", "action", "map")


class OverlapCheck:
    def __init__(self) -> None:
        self.seen: Tables = {}

    def add(self, _series_id: str, rows: Tables) -> None:
        for name, found in rows.items():
            self.seen.setdefault(name, []).extend(found)

    def compare(self, grid: Tables) -> Counter:
        counts: Counter = Counter()
        counts["overlap:series"] = len({g["series_id"] for g in self.seen.get("games", [])})
        self._games(counts, grid)
        self._rounds(counts, grid)
        self._comps(counts, grid)
        self._vetoes(counts, grid)
        return counts

    def _games(self, counts: Counter, grid: Tables) -> None:
        mine = {g["game_id"]: g for g in grid["games"]}
        counts["overlap:maps"] = len(self.seen.get("games", []))
        for g in self.seen.get("games", []):
            other = mine.get(g["game_id"])
            if other is None:
                continue
            counts["overlap:maps_found"] += 1
            matched = [g[f] == other[f] for f in GAME_FIELDS]
            for field, same in zip(GAME_FIELDS, matched, strict=True):
                counts[f"overlap:map_{field}"] += same
            counts["overlap:map_all_fields"] += all(matched)

    def _rounds(self, counts: Counter, grid: Tables) -> None:
        mine = {(r["game_id"], r["round"], r["team_id"]): r for r in grid["rounds"]}
        for r in self.seen.get("rounds", []):
            other = mine.get((r["game_id"], r["round"], r["team_id"]))
            if other is None:
                continue
            counts["overlap:rounds_found"] += 1
            counts["overlap:round_side_and_winner"] += (
                r["side"] == other["side"] and r["won"] == other["won"]
            )
            counts["overlap:round_win_type"] += r["win_type"] == other["win_type"]

    def _comps(self, counts: Counter, grid: Tables) -> None:
        mine = {(c["game_id"], c["team_id"]): c["comp"] for c in grid["comps"]}
        for c in self.seen.get("comps", []):
            if (c["game_id"], c["team_id"]) in mine:
                counts["overlap:comps_found"] += 1
                counts["overlap:comps_same"] += c["comp"] == mine[c["game_id"], c["team_id"]]

    def _vetoes(self, counts: Counter, grid: Tables) -> None:
        def steps(rows: list[Row]) -> dict[str, list[tuple]]:
            found: dict[str, list[tuple]] = {}
            for v in sorted(rows, key=lambda v: (v["series_id"], v["seq"])):
                found.setdefault(v["series_id"], []).append(tuple(v[f] for f in VETO_FIELDS))
            return found

        mine, theirs = steps(grid["vetoes"]), steps(self.seen.get("vetoes", []))
        for sid, found in theirs.items():
            if sid in mine:
                counts["overlap:veto_series_found"] += 1
                counts["overlap:veto_series_same"] += found == mine[sid]
