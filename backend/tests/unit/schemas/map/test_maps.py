import pytest
from pydantic import ValidationError

from val_scout.schemas.map.maps import Frame, MapLayer

FRAME = Frame(image="val-catalog:x", grid=100)


def test_map_layer_valid() -> None:
    layer = MapLayer(grid=100, frame=FRAME, columns=["cell", "count"], rows=[[9999, 1]], names={})
    assert layer.rows == [[9999, 1]]


def test_map_layer_cell_bounds() -> None:
    with pytest.raises(ValidationError):
        MapLayer(grid=100, frame=FRAME, columns=["cell", "count"], rows=[[10000, 1]], names={})


def test_map_layer_row_length() -> None:
    with pytest.raises(ValidationError):
        MapLayer(grid=100, frame=FRAME, columns=["cell", "count"], rows=[[1]], names={})


def test_map_layer_u_v_match_the_rows() -> None:
    kw = {"grid": 2, "frame": FRAME, "columns": ["cell", "count"], "rows": [[3, 1]], "names": {}}
    assert MapLayer(**kw, u=[0.75], v=[0.75]).u == [0.75]
    with pytest.raises(ValidationError):
        MapLayer(**kw, u=[0.75], v=[])
