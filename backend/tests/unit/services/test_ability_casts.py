# The casts per ability the utility map draws, from its cells; /spots carries them as `drawn`.

from val_scout.core.evidence import Rate
from val_scout.schemas.enums import Unit
from val_scout.schemas.maps import Frame, MapLayer
from val_scout.schemas.spots import AbilityRow
from val_scout.services.maps import drawn_casts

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


def test_drawn_adds_the_cells_of_one_ability() -> None:
    assert drawn_casts(layer([[1, 0, 1, 8], [2, 1, 1, 9], [3, 0, 0, 8]])) == {
        "trapwire": 17,
        "smoke": 8,
    }


def test_no_cells_draw_nothing() -> None:
    assert drawn_casts(layer([])) == {}


def test_the_row_defaults_to_nothing_drawn() -> None:
    assert row("smoke", "omen", 30).drawn == 0
