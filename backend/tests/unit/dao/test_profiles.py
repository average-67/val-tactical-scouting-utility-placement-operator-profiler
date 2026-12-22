import json
import os
import subprocess
import sys
from typing import TYPE_CHECKING

from val_scout.dao.profiles import Profiles

if TYPE_CHECKING:
    from pathlib import Path


def _data(tmp_path: Path) -> Path:
    teams = {
        "a": {"country": "us", "region": "North America", "tag": "A", "colour": "#000000"},
        "b": {"country": "ru"},
    }
    players = {
        "x": {"country": "br", "region": "Brazil"},
        "y": {"country": "by", "region": "Europe"},
    }
    (tmp_path / "teams.json").write_text(
        json.dumps({"source": "Liquipedia", "fetched": "2026-12-12", "teams": teams})
    )
    (tmp_path / "players.json").write_text(
        json.dumps({"source": "wiki", "fetched": "2026-12-18", "players": players})
    )
    return tmp_path


def test_a_team_takes_its_country_colours_and_logos(tmp_path: Path) -> None:
    logos = tmp_path / "logos"
    logos.mkdir()
    (logos / "a.png").write_bytes(b"")
    (logos / "a.dark.png").write_bytes(b"")
    team = Profiles(logos, _data(tmp_path)).team("a")
    assert team == {
        "country": "us",
        "region": "North America",
        "tag": "A",
        "colour": "#000000",
        "ink": None,
        "logo": "/logos/a.png",
        "logo_dark": "/logos/a.dark.png",
    }


def test_hidden_countries_and_missing_logos_are_null(tmp_path: Path) -> None:
    found = Profiles(None, _data(tmp_path))
    assert found.team("b")["country"] is None
    assert found.team("b")["logo"] is None
    assert found.players == {
        "x": {"country": "br", "region": "Brazil"},
        "y": {"country": None, "region": "Europe"},
    }


def test_the_snapshots_load_where_the_locale_is_not_utf8() -> None:
    # Windows defaults to cp1252; C without coercion is ASCII on Linux
    env = {**os.environ, "PYTHONUTF8": "0", "PYTHONCOERCECLOCALE": "0", "LC_ALL": "C"}
    code = (
        "from val_scout.core.callouts import callouts\n"
        "from val_scout.dao.profiles import Profiles\n"
        "from val_scout.ingest.teams import liquipedia_names\n"
        "from val_scout.services import accuracy\n"
        "Profiles()\n"
        "liquipedia_names()\n"
        "callouts('lotus')\n"
    )
    done = subprocess.run(  # noqa: S603
        [sys.executable, "-X", "utf8=0", "-c", code],
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert done.returncode == 0, done.stderr
