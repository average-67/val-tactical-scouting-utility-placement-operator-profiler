# The utility map's casts per ability: drawn from its cells, the total from the spots table.

from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Unit
from val_scout.schemas.maps import Frame, MapLayer
from val_scout.schemas.spots import AbilityRow, SpotsOut
from val_scout.services.maps import ability_casts

FRAME = Frame(image="val-catalog:x", grid=20)


def layer(rows: list[list[int]]) -> MapLayer:
    names = {"side": ["attacker", "defender"], "ability": ["smoke", "trapwire"]}
    return MapLayer(
        grid=20, frame=FRAME, columns=["cell", "side", "ability", "count"], rows=rows, names=names
    )


def row(ability: str, agent: str, uses: int, *, hidden: bool = False) -> AbilityRow:
    casts = Rate(x=0 if hidden else uses, n=0 if hidden else 500, unit=Unit.casts, hidden=hidden)
    rounds = Rate(x=0, n=0, unit=Unit.rounds)
    return AbilityRow(
        ability=ability,
        agent=agent,
        cls="other",
        uses=casts,
        rounds=rounds,
        buy_phase=casts,
        median_t=None,
        timed=casts,
        top_player=None,
    )


def spots(*rows: AbilityRow) -> SpotsOut:
    return SpotsOut(grid=20, frame=FRAME, spots=[], abilities=list(rows))


def test_drawn_from_the_cells_and_total_from_the_spots_table() -> None:
    got = ability_casts(layer([[1, 0, 1, 8], [2, 1, 1, 9]]), spots(row("trapwire", "cypher", 110)))
    assert [(a.ability, a.casts_total, a.casts_drawn) for a in got] == [("trapwire", 110, 17)]


def test_two_agents_of_one_ability_add_up_and_a_hidden_one_hides_the_total() -> None:
    both = spots(row("smoke", "omen", 30), row("smoke", "brimstone", 20))
    assert [(a.casts_total, a.casts_drawn) for a in ability_casts(layer([]), both)] == [(50, 0)]
    hidden = spots(row("smoke", "omen", 30), row("smoke", "brimstone", 1, hidden=True))
    found = ability_casts(layer([[3, 0, 0, 8]]), hidden)
    assert [(a.ability, a.casts_total, a.casts_drawn) for a in found] == [("smoke", None, 8)]


def test_no_spots_answer_leaves_the_total_unknown() -> None:
    got = ability_casts(layer([[1, 0, 1, 8]]), None)
    assert [(a.ability, a.casts_total, a.casts_drawn) for a in got] == [("trapwire", None, 8)]
