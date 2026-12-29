from collections import Counter, defaultdict
from functools import lru_cache
from typing import TYPE_CHECKING

from val_scout.core.abilities import CLASSES, NOT_UTILITY, ULTIMATES, kind_of
from val_scout.dao.build_reads import utility as utility_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.players import KindUse, UtilityUse
from val_scout.services import fights

if TYPE_CHECKING:
    from sqlalchemy import Connection

WHOLE_TEAM = ""


class Use:
    def __init__(self) -> None:
        self.maps = 0
        self.used: Counter[str] = Counter()
        self.unused: Counter[str] = Counter()

    def add(self, other: Use) -> None:
        self.used.update(other.used)
        self.unused.update(other.unused)

    def out(self) -> UtilityUse:
        return UtilityUse(
            maps=self.maps,
            kinds=[
                KindUse(kind=k, used=self.used[k], unused=self.unused[k])
                for k in CLASSES
                if self.used[k] or self.unused[k]
            ],
        )


def _left(charges: str | None) -> list[tuple[str, int]]:
    held = [item.rsplit(":", 1) for item in (charges or "").split(",") if item]
    return [
        ("ultimate" if ability in ULTIMATES else kind_of(ability), int(n))
        for ability, n in held
        if ability not in NOT_UTILITY
    ]


@per_run
@lru_cache(maxsize=1)
def _games(conn: Connection, team: str) -> dict[str, dict[str, Use]]:
    out: dict[str, dict[str, Use]] = defaultdict(lambda: defaultdict(Use))
    for game, player, charges, rounds, ultimates in utility_reads.player_rounds(conn, team):
        use = out[game][player]
        use.used["ultimate"] += ultimates
        for kind, n in _left(charges):
            use.unused[kind] += rounds * n
    for game, player, ability, n in utility_reads.player_casts(conn, team):
        out[game][player].used[kind_of(ability)] += n
    return out


def build(
    conn: Connection, team: str, window: str, map_name: str | None = None
) -> dict[str, UtilityUse]:
    played, out = _games(conn, team), defaultdict(Use)
    for game, _, _ in fights.slice_games(conn).get((team, window, map_name or ""), []):
        found = played.get(game, {})
        out[WHOLE_TEAM].maps += bool(found)
        for player, use in found.items():
            out[player].maps += 1
            out[player].add(use)
            out[WHOLE_TEAM].add(use)
    return {who: use.out() for who, use in out.items() if use.maps}
