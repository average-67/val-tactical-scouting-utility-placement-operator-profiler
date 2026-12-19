import json
from collections import Counter
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from pathlib import Path

type Row = dict[str, Any]


# Returns (games checked, score mismatches); a game without rounds has 0 wins.
def integrity(games: list[Row], rounds: list[Row]) -> tuple[int, int]:
    wins: Counter[tuple] = Counter()
    for r in rounds:
        wins[r["game_id"], r["team_id"]] += bool(r["won"])
    bad = sum(
        wins[g["game_id"], g["team1_id"]] != g["team1_score"]
        or wins[g["game_id"], g["team2_id"]] != g["team2_score"]
        for g in games
    )
    return len(games), bad


# Game k must be the k-th veto pick or decider; an unplayed decider or missing game is no mismatch.
# Series with a veto and no valid game are never parsed, so veto_only cannot occur here.
def veto_status(games: list[Row], vetoes: list[Row]) -> dict[str, str]:
    played: dict[str, dict[int, str]] = {}
    for g in games:
        played.setdefault(g["series_id"], {})[g["game_number"]] = g["map"]
    picked: dict[str, list[str]] = {}
    for v in sorted(vetoes, key=lambda x: (x["series_id"], x["seq"])):
        if v["action"] != "ban":
            picked.setdefault(v["series_id"], []).append(v["map"])
    return {
        s: "games_only"
        if s not in picked
        else "agree"
        if all(picked[s][k - 1 : k] == [m] for k, m in maps.items())
        else "differ"
        for s, maps in played.items()
    }


class IngestReport:
    def __init__(self) -> None:
        self.counts: Counter[str] = Counter()

    def add_catalog(self, listed: list[Row], kept: list[Row]) -> None:
        self.counts["games:listed"] = len(listed)
        self.counts["games:kept"] = len(kept)
        self.counts["games:dropped_session_invalid"] = len(listed) - len(kept)
        sessions: dict[str, set] = {}
        for g in listed:
            sessions.setdefault(g["series_id"], set()).add(g["session"])
        self.counts["check:multi_session"] = sum(len(v) > 1 for v in sessions.values())
        self.counts["series:read"] = len({g["series_id"] for g in kept})
        self.counts["series:listed"] = len({g["series_id"] for g in listed})

    def add_checks(self, games: list[Row], vetoes: list[Row]) -> None:
        for status in veto_status(games, vetoes).values():
            self.counts[f"check:veto_{status}"] += 1

    def add_series(self, stats: Counter) -> None:
        self.counts.update(stats)

    def add_tables(self, tables: dict[str, list[Row]]) -> None:
        for name, rows in tables.items():
            self.counts[f"rows:{name}"] = len(rows)
        games, mismatched = integrity(tables["games"], tables["rounds"])
        self.counts["integrity:games_checked"] = games
        self.counts["integrity:score_mismatch"] = mismatched
        self.counts["games:without_rounds"] = (
            self.counts["games:kept"] - self.counts["games:with_rounds"]
        )

    # the Open Access rows beside the starter counts, and the check of the series in both
    def add_open_access(self, extra: dict[str, list[Row]], overlap: Counter) -> None:
        for name, rows in extra.items():
            self.counts[f"open_access:rows:{name}"] = len(rows)
        self.counts["open_access:series_added"] = len({g["series_id"] for g in extra["games"]})
        self.counts["open_access:series_in_starter_data"] = overlap["overlap:series"]
        games, mismatched = integrity(extra["games"], extra["rounds"])
        self.counts["open_access:games_checked"] = games
        self.counts["open_access:score_mismatch"] = mismatched
        self.counts.update(overlap)

    def rows(self) -> list[Row]:
        return [{"metric": k, "value": self.counts[k]} for k in sorted(self.counts)]

    def write(self, json_path: Path) -> None:
        json_path.write_text(json.dumps(dict(sorted(self.counts.items())), indent=2) + "\n")

    def lines(self) -> list[str]:
        width = max(map(len, self.counts), default=0)
        return [f"{k:<{width}}  {self.counts[k]:>10,}" for k in sorted(self.counts)]
