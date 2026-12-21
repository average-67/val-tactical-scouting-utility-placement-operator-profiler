from typing import Literal, Self

from pydantic import Field, model_validator

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import ComboKind, FightKind, Side
from val_scout.schemas.window import Windowed


class Frame(Out):
    """Where cell numbers sit: counted on the minimap image of the Riot content catalog."""

    image: str = Field(
        description='The map image the cells are counted on: "val-catalog:<map uuid>".'
    )
    grid: int = Field(description="Cells per side of the image.")
    origin: Literal["top-left"] = Field(
        default="top-left", description="Row 0 is the top of the image, column 0 the left."
    )


class MapLayer(Out):
    """Spots on the map image as rows of integer columns; string columns index a name table."""

    grid: int = Field(
        description="Cells per side; cell = row * grid + col, row from the top, column from the "
        "left of the minimap image."
    )
    frame: Frame = Field(description="How to place cells on the minimap image.")
    columns: list[str] = Field(
        description='Column names; the first is "cell", the last is "count".'
    )
    rows: list[list[int]] = Field(description="One row per spot group, one integer per column.")
    names: dict[str, list[str]] = Field(
        description="For each index column, the string table its integers point into."
    )
    u: list[float] = Field(
        default_factory=list,
        description="Per row of `rows`, the cell centre across the image, 0..1 from the left: "
        "(col + 0.5) / grid.",
    )
    v: list[float] = Field(
        default_factory=list,
        description="Per row of `rows`, the cell centre down the image, 0..1 from the top: "
        "(row + 0.5) / grid.",
    )

    @model_validator(mode="after")
    def _check_rows(self) -> Self:
        if self.u and not len(self.u) == len(self.v) == len(self.rows):
            msg = "u and v need one value per row"
            raise ValueError(msg)
        cell = self.columns.index("cell") if "cell" in self.columns else None
        for row in self.rows:
            if len(row) != len(self.columns):
                msg = f"row has {len(row)} values, expected {len(self.columns)}"
                raise ValueError(msg)
            if cell is not None and not 0 <= row[cell] < self.grid * self.grid:
                msg = f"cell {row[cell]} is outside the {self.grid} grid"
                raise ValueError(msg)
        return self


class StackedRow(Out):
    """Rounds in which the team cast 3+ setups of one kind from one area, on one side."""

    side: Side = Field(description="The team's side in those rounds.")
    area: str = Field(description="The nearest callout of the casting cells, or the map area.")
    kind: str = Field(description="Utility kind: placeable, recon, smoke, wall, stall or flash.")
    rounds: Share = Field(
        description="Rounds with 3+ casts of the kind in the area of the "
        "team's rounds on the map on that side."
    )


class TimeRow(Out):
    """Rounds with a cast of one kind in one window of the round clock."""

    start: int = Field(description="Window start, seconds after the buy phase.")
    end: int = Field(description="Window end (not included), seconds after the buy phase.")
    kind: str = Field(description="Utility kind: placeable, recon, smoke, wall, stall or flash.")
    rounds_with: Share = Field(
        description="Rounds with a cast of the kind in the window, of the team's rounds on the map."
    )
    rounds_two_plus: Share | None = Field(
        default=None,
        description="Smoke only: rounds with 2+ smoke casts in the window, of the same rounds.",
    )


class SmokeByRow(Out):
    """Rounds with a smoke cast by a point of the round clock: the tested call."""

    seconds: int = Field(description="Seconds after the buy phase.")
    rounds: Share = Field(
        description="Rounds whose first smoke was cast by then, of the team's rounds on the map "
        "(`/accuracy` smoke_by_window)."
    )


class ComboRow(Out):
    """Rounds with a combo of casts close together."""

    combo: ComboKind = Field(description="Which casts: the tested ones are named in the enum.")
    rounds: Share = Field(
        description="Rounds with the combo, of the team's rounds on the map with any utility cast."
    )


class AnyCell(Out):
    """Rounds with a cast of any ability in one cell, on one side."""

    cell: int = Field(description="Cell, as in `rows`.")
    side: Side = Field(description="The team's side in those rounds.")
    rounds: Share = Field(
        description="Rounds with a cast of any ability in the cell of the team's rounds on the "
        "map on that side."
    )


class HitCell(Out):
    """Rounds in which one ability of the team hit an enemy standing in one cell."""

    cell: int = Field(description="Cell the victim stood in, as in `rows`.")
    side: Side = Field(description="The team's side in those rounds.")
    ability: str = Field(description="The damaging ability.")
    rounds: Share = Field(
        description="count = rounds with a hit in the cell; total = the team's rounds with a cast "
        "of the ability on the map and side."
    )


class UtilityLayer(MapLayer, Windowed):
    """The team's utility casts on one map as cells; the casts per ability are in /spots."""

    stacked_rounds: Share = Field(
        default=Share(count=0, total=0),
        description="Defense rounds with 3+ placeable casts anywhere on the map, of the team's "
        "defense rounds on it: the tested call (`/accuracy` stacked_placeables).",
    )
    by_time: list[TimeRow] = Field(
        default_factory=list,
        description="Per window of the round clock and kind, the rounds with a cast: a record.",
    )
    smoke_by: list[SmokeByRow] = Field(
        default_factory=list,
        description="Rounds with a first smoke by 10, 20, 30 and 45 s: the tested call.",
    )
    combos: list[ComboRow] = Field(
        default_factory=list,
        description="Rounds with a flash and a wall, a flash and a smoke, a wall and a smoke "
        "(within 3 s) or two flashes (within 2 s).",
    )
    hits: list[HitCell] = Field(
        default_factory=list,
        description="Per damaging ability, cell and side, the rounds in which it hurt an enemy "
        "standing there (victim cells, never a round's position); a side, ability, agent, role "
        "or kind cut narrows it. `/accuracy` utility_hit_cells tests whether a team's top cells "
        "for an ability are hit again in its next event.",
    )
    cells_any: list[AnyCell] = Field(
        default_factory=list,
        description="Per cell and side, the rounds with any cast; side narrows it, an agent, "
        "role, kind or ability cut empties it.",
    )
    stacked: list[StackedRow] = Field(
        default_factory=list, description="Areas where the team stacks one kind, most rounds first."
    )


class FightCell(Out):
    """One place on the map where the team's players killed or died, on one side."""

    cell: int = Field(
        description="Cell: row * grid + col of the minimap image, as in `/maps/utility`."
    )
    u: float = Field(description="Cell centre across the image, 0..1 from the left.")
    v: float = Field(description="Cell centre down the image, 0..1 from the top.")
    callout: str | None = Field(description="The nearest callout, if one is near.")
    side: Side = Field(description="The team's side.")
    kind: FightKind = Field(description="kill: where the killer stood; death: where they died.")
    weapon: str | None = Field(
        description="The gun of the kill (`ability` for abilities); null for every weapon summed."
    )
    count: Share = Field(
        description="count = kills (or deaths) in the cell; total = all the team's kills (or "
        "deaths) on the map and side."
    )


class FightsLayer(Windowed):
    """Where the team kills from and dies on one map: the busiest cells per side. A record."""

    map: str = Field(description="The map.")
    cells: list[FightCell] = Field(
        description="Per side and kind, up to 12 cells over every weapon (weapon null), then per "
        "weapon (most kills first) up to 8 cells; each most first (ties by cell)."
    )
