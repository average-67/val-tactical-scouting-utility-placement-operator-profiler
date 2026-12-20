import os

# the fixtures are old and have no page events: read every game and give every team a page
os.environ.setdefault("VAL_SCOUT_SINCE", "")
os.environ.setdefault("VAL_SCOUT_PAGE_EVENTS", "")

from pathlib import Path
from typing import TYPE_CHECKING

import pytest

from support.export_run import run_export
from support.grid import G, build_db, make_grid
from val_scout.dao import run_cache
from val_scout.dao.engine import connect
from val_scout.export.leak.payload import Known

if TYPE_CHECKING:
    from collections.abc import Iterator

TESTS = Path(__file__).parent
TIERS = ("unit", "integration", "e2e")


# no test reads the real app database: an app opened without settings finds none
@pytest.fixture(autouse=True, scope="session")
def no_real_app_db(tmp_path_factory: pytest.TempPathFactory) -> Iterator[None]:
    with pytest.MonkeyPatch.context() as mp:
        mp.setenv("VAL_SCOUT_APP_DB", str(tmp_path_factory.mktemp("none") / "app.duckdb"))
        yield


# no test reads the real Open Access folder either
@pytest.fixture(autouse=True, scope="session")
def no_real_open_access(tmp_path_factory: pytest.TempPathFactory) -> Iterator[None]:
    with pytest.MonkeyPatch.context() as mp:
        mp.setenv("GRID_OA_DIR", str(tmp_path_factory.mktemp("none")))
        yield


# the build reads are kept per connection for one export run: no test sees another's
@pytest.fixture(autouse=True)
def fresh_reads() -> Iterator[None]:
    yield
    run_cache.clear()


@pytest.fixture
def grid_dir(tmp_path: Path) -> Path:
    return make_grid(tmp_path)


@pytest.fixture
def db2(tmp_path: Path) -> Path:
    return build_db(tmp_path, (G, "g2"))


@pytest.fixture(scope="session")
def shared_db2(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return build_db(tmp_path_factory.mktemp("shared"), (G, "g2"))


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    for item in items:
        tier = item.path.relative_to(TESTS).parts[0]  # the top folder, at any depth below it
        if tier in TIERS:
            item.add_marker(getattr(pytest.mark, tier))


@pytest.fixture(scope="session")
def shared_db3(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return build_db(tmp_path_factory.mktemp("shared3"), (G, "g2", "g3"))


# the app database exported from a fixture build database, next to it
def export(build_path: Path) -> Path:
    out = build_path.parent / "data" / "app.duckdb"
    build = connect(build_path, read_only=True)
    try:
        manifest = run_export(build, out)
    finally:
        build.dispose()
    assert manifest.issues == ()
    return out


@pytest.fixture(scope="session")
def app_db2(shared_db2: Path) -> Path:
    return export(shared_db2)


@pytest.fixture(scope="session")
def app_db(shared_db3: Path) -> Path:
    return export(shared_db3)


# what the leak scan knows of the shared3 build: its GRID IDs, handles and kept units
@pytest.fixture(scope="session")
def known(shared_db3: Path) -> Known:
    build = connect(shared_db3, read_only=True)
    try:
        return Known.of(build)
    finally:
        build.dispose()
