from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.enums import Side, Unit
from val_scout.schemas.spots import Spot


# a made-up spot: `x` of `n` rounds, every cast a setup
def spot(cell: int, x: int, n: int, side: Side = Side.defender, ability: str = "trap") -> Spot:
    return Spot(
        cell=cell,
        side=side,
        ability=ability,
        agent="cypher",
        rounds=Rate(x=x, n=n, unit=Unit.rounds),
        league=Rate(x=0, n=0, unit=Unit.rounds),
        maps=Rate(x=2, n=2, unit=Unit.maps),
        early=Rate(x=x, n=x, unit=Unit.casts),
        evidence=Evidence.history,
        players=[],
        median_t=None,
        timed=Rate(x=0, n=x, unit=Unit.casts),
    )
