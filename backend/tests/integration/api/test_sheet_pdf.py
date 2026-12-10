import re
from typing import TYPE_CHECKING

import pytest

from support.client import client_of

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"
PARAMS = {"opponent": "beta", "window": "cup"}


@pytest.fixture(scope="module")
def local(app_db: Path) -> TestClient:
    return client_of(app_db)


def test_sheet_pdf_is_a_downloadable_pdf(local: TestClient) -> None:
    r = local.get(f"{T}/sheet.pdf", params=PARAMS)
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert re.fullmatch(
        r'attachment; filename="[a-z0-9._-]+\.pdf"', r.headers["content-disposition"]
    )
    assert r.content.startswith(b"%PDF")
    assert r.content.rstrip().endswith(b"%%EOF")
    assert len(re.findall(rb"/Type\s*/Page\b", r.content)) <= 2


def test_filters_pass_through_to_the_file_name(local: TestClient) -> None:
    other = local.get(f"{T}/sheet.pdf", params=PARAMS | {"window": "all"})
    cup = local.get(f"{T}/sheet.pdf", params=PARAMS)
    assert other.headers["content-disposition"] != cup.headers["content-disposition"]
    assert "cup" in cup.headers["content-disposition"]


# the same checks as /sheet: the same errors
@pytest.mark.parametrize(
    "params",
    [
        {"opponent": "nope"},
        {},
        {"opponent": "alpha"},
        {"opponent": "beta", "window": "nowhere"},
    ],
)
def test_errors_match_the_sheet(local: TestClient, params: dict) -> None:
    a = local.get(f"{T}/sheet", params=params)
    b = local.get(f"{T}/sheet.pdf", params=params)
    assert a.status_code != 200
    assert (b.status_code, b.json()) == (a.status_code, a.json())


def test_unknown_team_is_the_same_404(local: TestClient) -> None:
    a = local.get("/api/teams/zzz/sheet", params=PARAMS)
    b = local.get("/api/teams/zzz/sheet.pdf", params=PARAMS)
    assert (b.status_code, b.json()) == (a.status_code, a.json())
