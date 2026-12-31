import json

from val_scout.core.settings import DATA


class Logos:
    def __init__(self, address: str | None = None) -> None:
        names = json.loads((DATA / "logos.json").read_text(encoding="utf-8"))
        self._names = frozenset(names) if address else frozenset()
        self._address = address

    def of(self, team: str) -> dict[str, str | None]:
        return {"logo": self._find(team), "logo_dark": self._find(f"{team}.dark")}

    def _find(self, name: str) -> str | None:
        return f"{self._address}/{name}.avif" if name in self._names else None
