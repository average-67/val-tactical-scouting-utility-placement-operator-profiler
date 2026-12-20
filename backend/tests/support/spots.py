from val_scout.core.evidence import Share
from val_scout.schemas.enums import Side
from val_scout.schemas.spots import Spot


# a made-up spot: `x` of `n` rounds, every cast a setup
def spot(cell: int, x: int, n: int, side: Side = Side.defender, ability: str = "trap") -> Spot:
    return Spot(
        cell=cell,
        side=side,
        ability=ability,
        agent="cypher",
        rounds=Share(count=x, total=n),
        league=Share(count=0, total=0),
        maps=Share(count=2, total=2),
        early=Share(count=x, total=x),
        players=[],
        median_t=None,
        timed=Share(count=0, total=x),
    )
