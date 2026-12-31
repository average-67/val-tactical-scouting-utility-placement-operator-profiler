from collections import Counter
from datetime import UTC, datetime

from val_scout.core.numbers.evidence import Share
from val_scout.evaluate.players.operator_use import Stand, setup_cells


def _stand(number: int, event: str, team: str, cell: int) -> Stand:
    at = datetime(2026, 1, number, tzinfo=UTC)
    return Stand(number, ord(event), event, at, team, "lotus", Counter({cell: 9, 99: 1}))


def test_the_usual_cell_of_the_team_is_scored_against_the_one_of_all_teams() -> None:
    stands = [
        _stand(1, "a", "t", 7),
        *(_stand(n, "a", "u", 3) for n in range(2, 5)),
        _stand(10, "b", "t", 7),
        _stand(11, "b", "u", 3),
        _stand(12, "b", "new", 3),
    ]
    note = setup_cells(stands)
    assert (note.hit, note.league) == (Share(count=2, total=2), Share(count=1, total=2))
    assert (note.teams, note.maps) == (2, 2)
