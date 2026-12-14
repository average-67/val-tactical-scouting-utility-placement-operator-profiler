from collections import defaultdict
from dataclasses import dataclass
from functools import cached_property
from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.core.callouts import callouts
from val_scout.core.errors import NotFound
from val_scout.core.evidence import Rate
from val_scout.core.floor import GRID
from val_scout.core.last import last_count
from val_scout.core.minimaps import frame_image
from val_scout.core.order import ranked
from val_scout.core.rules import EXPORT_VERSION
from val_scout.core.windows import PATCHES
from val_scout.dao.answers import AnswerDao
from val_scout.dao.app_schema import answers, catalog_teams, catalog_windows
from val_scout.dao.counters import CounterDao
from val_scout.schemas.enums import ErrorCode, Feature, HealthStatus, Unit
from val_scout.schemas.maps import CalloutEntry, Frame, LabelEntry, OutlineOut
from val_scout.schemas.team import Filters, HealthOut, OpponentEntry, TeamEntry, TeamMapsEntry

if TYPE_CHECKING:
    from sqlalchemy import Engine

BOX = ("x0", "x1", "y0", "y1")


@dataclass(frozen=True, slots=True)
class WindowRow:
    key: str  # "all", a season year, an event slug or a patch range, as in /api/filters
    games: int


# Cached reads are safe because the app database never changes while the app runs.
class Catalog:
    def __init__(self, engine: Engine) -> None:
        self.answers = AnswerDao(engine)
        self.counters = CounterDao(engine)
        self.engine = engine
        self._meta: dict[str, str | None] = {}

    def health(self) -> HealthOut:
        version = self.answers.manifest("version")
        if version is None:
            return HealthOut(
                status=HealthStatus.no_data, data_cut="", teams=0, maps=0, export_version=""
            )
        maps = int(str(self.answers.manifest("maps")))
        return HealthOut(
            status=HealthStatus.ok if maps else HealthStatus.no_data,
            data_cut=str(self.answers.manifest("data_cut")),
            teams=int(str(self.answers.manifest("teams"))),
            maps=maps,
            export_version=str(version),
        )

    # Reject an older export rather than answer incorrectly.
    @cached_property
    def _teams(self) -> list[TeamEntry]:
        if (got := self.answers.manifest("version")) != EXPORT_VERSION:
            msg = (
                f"the app database was exported as version {got}, this code reads version "
                f"{EXPORT_VERSION}: re-run `uv run val-scout export`"
            )
            raise RuntimeError(msg)
        c = catalog_teams.c
        query = select(catalog_teams).order_by(c.maps.desc(), c.name, c.team)
        with self.engine.connect() as db:
            found = db.execute(query).mappings().all()
        return [
            TeamEntry(
                slug=r["team"],
                name=r["name"],
                tag=r["tag"],
                league=r["league"],
                games=r["maps"],
                wins=r["wins"],
                series=Rate(
                    x=r["series_won"], n=r["series"], unit=Unit.series, hidden=r["series_hidden"]
                ),
            )
            for r in found
        ]

    @cached_property
    def _windows(self) -> dict[str, list[WindowRow]]:
        out: dict[str, list[WindowRow]] = defaultdict(list)
        c = catalog_windows.c
        query = select(catalog_windows).order_by(c.team, c.window)
        with self.engine.connect() as db:
            for team, window, games in db.execute(query):
                out[team].append(WindowRow(window, games))
        return out

    # team -> alias key -> the window it names: the `also` keys of each filters entry that are not
    # windows of their own
    @cached_property
    def _aliases(self) -> dict[str, dict[str, str]]:
        out: dict[str, dict[str, str]] = {}
        for team, window, _, body in self.answers.of(Feature.filters):
            if window or not isinstance(body, dict):
                continue
            keys = {w.key for w in self.windows(team)}
            for entry in body.get("windows", []):
                for alias in entry.get("also", []):
                    if alias not in keys and entry["value"] in keys:
                        out.setdefault(team, {})[alias] = entry["value"]
        return out

    # the window a key names for the team: itself, or the window of the same maps
    def canonical(self, team: str, key: str) -> str:
        return self._aliases.get(team, {}).get(key, key)

    # every table read here, read now: the first request then reads none
    def warm(self) -> None:
        _ = self._teams, self._windows, self._aliases, self.slugs, self._maps

    @cached_property
    def slugs(self) -> frozenset[str]:
        return frozenset(t.slug for t in self._teams)

    def teams(self) -> list[TeamEntry]:
        return self._teams

    def check_export_version(self) -> None:
        if self.answers.manifest("version") is not None:
            self.teams()

    def windows(self, team: str) -> list[WindowRow]:
        return self._windows.get(team, [])

    # the team's meta window as its filters answer names it; an answer without the field (older
    # fixtures) falls back to its first patch range
    def meta_window(self, team: str) -> str | None:
        if team not in self._meta:
            got = self.answers.get(Feature.filters, team=team)
            found: dict = got if isinstance(got, dict) else {}
            first = next((w.key for w in self.windows(team) if w.key.startswith(PATCHES)), None)
            meta = found.get("meta")
            self._meta[team] = (meta or {}).get("value") if "meta" in found else first
        return self._meta[team]

    def games(self, team: str, window: str) -> int:
        return next((w.games for w in self.windows(team) if w.key == window), 0)

    def shares_window(self, team: str, opponent: str, window: str) -> bool:
        return self.games(team, window) > 0 and self.games(opponent, window) > 0

    # the other teams the opponent check accepts in the window, most maps first; a Last N window
    # takes no opponent
    def teams_with_maps(self, team: str, window: str) -> list[TeamMapsEntry]:
        if last_count(window) is not None:
            return []
        found = {t: self.games(t, window) for t in self.slugs - {team}}
        return [TeamMapsEntry(team=t, maps=n) for t, n in ranked(found) if n > 0]

    @cached_property
    def _maps(self) -> list[str]:
        m = answers.c.map
        query = select(m).distinct().where(m != "").order_by(m)
        with self.engine.connect() as db:
            return list(db.execute(query).scalars())

    def maps(self) -> list[str]:
        return self._maps

    def outline(self, map_name: str) -> OutlineOut:
        if map_name not in self.maps():
            raise NotFound(ErrorCode.map_not_found, map=map_name)
        cells = self.counters.outline(map_name)
        # a map whose cells all fell under the sample rule still has an (empty) outline
        first = cells[0] if cells else {"bins": 0} | dict.fromkeys(BOX, 0.0)
        return OutlineOut(
            map=map_name,
            bins=first["bins"],
            **{k: first[k] for k in BOX},
            cells=[(r["i"], r["j"], r["n"]) for r in cells],
            labels=[LabelEntry.model_validate(r) for r in self.counters.labels(map_name)],
            callout_grid=GRID,
            frame=Frame(image=frame_image(map_name), grid=GRID),
            callouts=[CalloutEntry(name=n, cell=c) for n, c in callouts(map_name)],
        )

    # the opponents with a stored slice in the window, with their maps (on the map, when given)
    def opponent_maps(
        self, team: str, window: str, map_name: str | None = None
    ) -> list[OpponentEntry]:
        found = self.answers.get(Feature.filters, team=team, window=window)
        listed = found.get("opponents", []) if isinstance(found, dict) else []
        entries = [OpponentEntry.model_validate(o) for o in listed]
        if not map_name:
            return entries
        return [
            e.model_copy(update={"maps": m.maps})
            for e in entries
            for m in e.by_map
            if m.map == map_name
        ]

    def opponents(self, team: str, window: str, map_name: str | None) -> list[str]:
        return [e.team for e in self.opponent_maps(team, window, map_name)]

    # the team's maps behind an answer: in the window, on the map and against the opponent when set
    def maps_in(
        self, team: str, window: str, map_name: str | None = None, opponent: str | None = None
    ) -> int:
        if opponent:
            found = self.opponent_maps(team, window, map_name)
            return next((e.maps or 0 for e in found if e.team == opponent), 0)
        if not map_name:
            return self.games(team, window)
        on_map = self.filter_values(team, map_name).windows
        return next((w.games for w in on_map if w.value == window), 0)

    def filter_values(self, team: str, map_name: str | None) -> Filters:
        if team not in self.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        found = self.answers.get(Feature.filters, team=team, map=map_name)
        return Filters.model_validate(found or {"values": [], "windows": []})
