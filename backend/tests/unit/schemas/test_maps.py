import pytest
from pydantic import ValidationError

from val_scout.schemas.maps import MapLayer


def test_map_layer_valid() -> None:
    layer = MapLayer(grid=100, columns=["cell", "count"], rows=[[9999, 1]], names={})
    assert layer.rows == [[9999, 1]]


def test_map_layer_cell_bounds() -> None:
    with pytest.raises(ValidationError):
        MapLayer(grid=100, columns=["cell", "count"], rows=[[10000, 1]], names={})


def test_map_layer_row_length() -> None:
    with pytest.raises(ValidationError):
        MapLayer(grid=100, columns=["cell", "count"], rows=[[1]], names={})
