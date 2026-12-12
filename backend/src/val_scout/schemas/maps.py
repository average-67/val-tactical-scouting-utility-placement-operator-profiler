from typing import Literal, Self

from pydantic import ConfigDict, Field, model_validator

from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped
from val_scout.schemas.enums import OutlineLabel


class Frame(Out):
    """Where cell numbers sit: counted on the minimap image of the Riot content catalog."""

    image: str = Field(
        description='The map image the cells are counted on: "val-catalog:<map uuid>".'
    )
    grid: int = Field(description="Cells per side of the image.")
    origin: Literal["top-left"] = Field(
        default="top-left", description="Row 0 is the top of the image, column 0 the left."
    )


class LabelEntry(Out):
    """A named place on a map outline with the samples behind it."""

    label: OutlineLabel = Field(description="Which place it is; the client words it.")
    x: float = Field(description="map x in centimetres: the centre of a 500 cm cell")
    y: float = Field(description="map y in centimetres: the centre of a 500 cm cell")
    n: int = Field(
        description="samples behind it: buy-phase casts for a spawn, plants for a plant site"
    )


class CalloutEntry(Out):
    """Our own plain name for a place on the map, as one cell of the layer frame."""

    name: str = Field(
        description="Plain English name, e.g. 'West site'; not from Riot's materials."
    )
    cell: int = Field(
        description="row * grid + col on the minimap image (`OutlineOut.frame`), the frame of "
        "`Spot.cell`; row 0 is the top."
    )


class OutlineOut(Out):
    """A map's walkable area as counted grid cells and place labels."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "map": "ascent",
                    "bins": 96,
                    "x0": -1200.0,
                    "x1": 9800.0,
                    "y0": -11500.0,
                    "y1": 2100.0,
                    "cells": [[40, 51, 37], [41, 51, 12]],
                    "labels": [{"label": "plant_site", "x": 6750.0, "y": -7250.0, "n": 120}],
                }
            ]
        }
    )

    map: str = Field(description="map name, as listed by /api/maps")
    bins: int = Field(description="cells per side of the square grid (96; 0 for an empty map)")
    x0: float = Field(description="left edge of the grid box, centimetres")
    x1: float = Field(description="right edge of the grid box, centimetres")
    y0: float = Field(description="bottom edge of the grid box, centimetres")
    y1: float = Field(description="top edge of the grid box, centimetres")
    cells: list[tuple[int, int, int]] = Field(
        description="[i, j, n]: column i (along x) and row j (along y), 0 to bins - 1, and n "
        "positions in that cell; cell i spans x0 + i * (x1 - x0 + 1) / bins onward; only cells "
        "with n >= 8 are listed"
    )
    labels: list[LabelEntry] = Field(description="spawns and plant sites, sorted by label, x, y")
    callout_grid: int = Field(description="cells per side of the frame `callouts[].cell` is in")
    frame: Frame = Field(description="The minimap image `callouts[].cell` is counted on.")
    callouts: list[CalloutEntry] = Field(
        description="Our own names for the spawns and plant sites, spawns first; empty for a map "
        "we have not named. A place by where it lies, not a landing spot."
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


class AbilityCasts(Out):
    """How many of one ability's casts the utility map draws."""

    ability: str = Field(description="Ability name, as in `names.ability`.")
    casts_total: int | None = Field(
        description="The team's casts of it in the window on the map (against the opponent when "
        "set): /spots `abilities[].uses` under the same key. Null when /spots hides it (too few "
        "to publish) or has no row for it."
    )
    casts_drawn: int = Field(
        description="Of those, the casts in the layer's cells: a cell needs 8+ casts to show, so "
        "casts_total - casts_drawn are not drawn."
    )


class UtilityLayer(MapLayer, Scoped):
    """The team's utility casts on one map as cells, with the casts each ability has."""

    abilities: list[AbilityCasts] = Field(
        default=[],
        description="Per ability cast (drawn or not), most casts first (ties by ability); "
        "composed per request from this layer and the /spots answer of the same key.",
    )
