import re

import pytest

from val_scout.api.app import contract
from val_scout.core.settings import SOURCE

FILES = SOURCE.parents[1] / "http"
REQUEST = re.compile(r"^([A-Z]+) \{\{host\}\}([^?\s]+)", re.MULTILINE)
ENDPOINTS = [
    (method.upper(), path) for path, item in contract()["paths"].items() for method in item
]


@pytest.mark.parametrize(("method", "path"), ENDPOINTS)
def test_every_endpoint_has_a_request(method: str, path: str) -> None:
    fits = re.compile(re.sub(r"\{\w+\}", "[^/]+", path))
    asked = {
        found
        for file in FILES.glob("*.http")
        for found in REQUEST.findall(file.read_text(encoding="utf-8"))
    }
    assert any(method == how and fits.fullmatch(where) for how, where in asked)
