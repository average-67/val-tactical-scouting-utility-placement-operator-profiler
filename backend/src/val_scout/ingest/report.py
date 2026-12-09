import json
from collections import Counter
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from pathlib import Path

type Row = dict[str, Any]


# (games checked, games whose round wins differ from the catalog score); a game without rounds
# has 0 wins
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


class IngestReport:
    def __init__(self) -> None:
        self.counts: Counter[str] = Counter()

    def add_catalog(self, listed: list[Row], kept: list[Row]) -> None:
        self.counts["games:listed"] = len(listed)
        self.counts["games:kept"] = len(kept)
        self.counts["games:dropped_session_invalid"] = len(listed) - len(kept)
        self.counts["series:read"] = len({g["series_id"] for g in kept})
        self.counts["series:listed"] = len({g["series_id"] for g in listed})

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

    def rows(self) -> list[Row]:
        return [{"metric": k, "value": self.counts[k]} for k in sorted(self.counts)]

    def write(self, json_path: Path) -> None:
        json_path.write_text(json.dumps(dict(sorted(self.counts.items())), indent=2) + "\n")

    def lines(self) -> list[str]:
        width = max(map(len, self.counts), default=0)
        return [f"{k:<{width}}  {self.counts[k]:>10,}" for k in sorted(self.counts)]
