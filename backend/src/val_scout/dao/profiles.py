import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
HIDDEN_COUNTRIES = frozenset({"ru", "by"})
LOGOS_URL = "/logos"


class Profiles:
    def __init__(self, logos: Path | None = None, data: Path = DATA) -> None:
        teams = json.loads((data / "teams.json").read_text(encoding="utf-8"))
        players = json.loads((data / "players.json").read_text(encoding="utf-8"))
        self.source: str = teams["source"]
        self.fetched: str = teams["fetched"]
        self._teams: dict[str, dict[str, str]] = teams["teams"]
        self.players_source: str = players["source"]
        self.players_fetched: str = players["fetched"]
        self.players = {h: _place(p) for h, p in players["players"].items()}
        files = logos.iterdir() if logos and logos.is_dir() else []
        self._logos = {f.stem: f.name for f in files if f.is_file()}

    def team(self, slug: str) -> dict[str, str | None]:
        info = self._teams.get(slug, {})
        return {
            **_place(info),
            "tag": info.get("tag"),
            "colour": info.get("colour"),
            "ink": info.get("ink"),
            "logo": self._url(slug),
            "logo_dark": self._url(f"{slug}.dark"),
        }

    def _url(self, stem: str) -> str | None:
        name = self._logos.get(stem)
        return f"{LOGOS_URL}/{name}" if name else None


def _place(info: dict[str, str]) -> dict[str, str | None]:
    country = info.get("country")
    return {
        "country": None if country in HIDDEN_COUNTRIES else country,
        "region": info.get("region"),
    }
