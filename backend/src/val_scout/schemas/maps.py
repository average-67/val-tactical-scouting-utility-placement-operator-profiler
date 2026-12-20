from typing import Literal, Self

from pydantic import Field, model_validator

from val_scout.schemas.base import Out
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


class UtilityLayer(MapLayer, Windowed):
    """The team's utility casts on one map as cells; the casts per ability are in /spots."""
