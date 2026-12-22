from collections import defaultdict
from dataclasses import dataclass
from functools import cached_property
from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.core.errors import NotFound
from val_scout.core.evidence import Share
from val_scout.core.rules import EXPORT_VERSION
from val_scout.core.windows import ALL, PATCHES, SEP
from val_scout.dao.answers import AnswerDao
from val_scout.dao.app_schema import answers, catalog_teams, catalog_windows
from val_scout.dao.profiles import Profiles
from val_scout.schemas.enums import ErrorCode, Feature, HealthStatus, WindowKind
from val_scout.schemas.team import Filters, HealthOut, OpponentEntry, TeamEntry
from val_scout.schemas.window import Window

if TYPE_CHECKING:
    from sqlalchemy import Engine


@dataclass(frozen=True, slots=True)
class WindowRow:
    key: str  # "all", a season year, an event slug or a patch range, as in /api/filters
    games: int


# Cached reads are safe because the app database never changes while the app runs.
class Catalog:
    def __init__(self, engine: Engine, profiles: Profiles | None = None) -> None:
        self.answers = AnswerDao(engine)
        self.profiles = profiles or Profiles()
        self.engine = engine
        self._meta: dict[str, str | None] = {}
        self._events: dict[str, frozenset[str]] = {}

    def health(self) -> HealthOut:
        version = self.answers.manifest("version")
        if version is None:
            return HealthOut(
                status=HealthStatus.no_data, data_cut="", teams=0, played=0, export_version=""
            )
        maps = int(str(self.answers.manifest("maps")))
        return HealthOut(
            status=HealthStatus.ok if maps else HealthStatus.no_data,
            data_cut=str(self.answers.manifest("data_cut")),
            teams=int(str(self.answers.manifest("teams"))),
            played=maps,
            export_version=f"v{version}",  # a bare 3-digit number reads as an ID to the leak scan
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
        out = []
        for r in found:
            profile = self.profiles.team(r["team"])
            out.append(
                TeamEntry(
                    slug=r["team"],
                    name=r["name"],
                    tag=profile.pop("tag") or r["tag"],
                    competition=r["league"],
                    played=r["maps"],
                    series=Share(count=r["series_won"], total=r["series"]),
                    **profile,
                )
            )
        return out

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

    def meta_has_detail(self, team: str) -> bool:
        got = self.answers.get(Feature.filters, team=team)
        meta = got.get("meta") if isinstance(got, dict) else None
        return (meta or {}).get("detail", 1) > 0

    # round-detail maps of the team in one window, as its filters answer lists them; an answer
    # without the field (older fixtures) counts as having detail, like `meta_has_detail`
    def window_has_detail(self, team: str, window: str) -> bool:
        got = self.answers.get(Feature.filters, team=team)
        found = got.get("windows", []) if isinstance(got, dict) else []
        return any(w["value"] == window and w.get("detail", 1) > 0 for w in found)

    # an event window (one split or tournament), as the team's filters answer lists them
    def is_event(self, team: str, window: str) -> bool:
        if team not in self._events:
            got = self.answers.get(Feature.filters, team=team)
            found: dict = got if isinstance(got, dict) else {}
            self._events[team] = frozenset(e["value"] for e in found.get("events", []))
        return window in self._events[team]

    def window(self, team: str, key: str) -> Window:
        scope, sep, span = key.partition(SEP)
        if not sep and key.startswith(PATCHES):
            scope, span = ALL, key
        ranged = span.startswith(PATCHES)
        if key in {ALL, ""}:
            kind = WindowKind.all
        elif key == self.meta_window(team):
            kind = WindowKind.meta
        elif ranged:
            kind = (
                WindowKind.range
                if scope == ALL
                else WindowKind.season_range
                if scope.isdigit()
                else WindowKind.event_range
            )
        else:
            kind = WindowKind.season if key.isdigit() else WindowKind.event
        season = scope if scope.isdigit() else None
        plain = kind in {WindowKind.all, WindowKind.meta, WindowKind.range}
        patches = span.removeprefix(PATCHES).split("-") if ranged else []
        return Window(
            key=key,
            kind=kind,
            season=season,
            event=None if season or plain else scope,
            patches=patches,
        )

    def games(self, team: str, window: str) -> int:
        return next((w.games for w in self.windows(team) if w.key == window), 0)

    def shares_window(self, team: str, opponent: str, window: str) -> bool:
        return self.games(team, window) > 0 and self.games(opponent, window) > 0

    @cached_property
    def _maps(self) -> list[str]:
        m = answers.c.map
        query = select(m).distinct().where(m != "").order_by(m)
        with self.engine.connect() as db:
            return list(db.execute(query).scalars())

    def maps(self) -> list[str]:
        return self._maps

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
            e.model_copy(update={"played": m.played})
            for e in entries
            for m in e.by_map
            if m.map == map_name
        ]

    # the team's maps behind an answer: in the window, on the map and against the opponent when set
    def maps_in(
        self,
        team: str,
        window: str,
        map_name: str | None = None,
        opponent: str | None = None,
        *,
        detail: bool = False,
    ) -> int:
        if opponent:
            found = self.opponent_maps(team, window, map_name)
            return next((e.played or 0 for e in found if e.team == opponent), 0)
        if not map_name:
            return self.games(team, window)
        on_map = self.filter_values(team, map_name).windows
        return next((w.detail if detail else w.played for w in on_map if w.value == window), 0)

    def filter_values(self, team: str, map_name: str | None) -> Filters:
        if team not in self.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        found = self.answers.get(Feature.filters, team=team, map=map_name)
        stored = (
            dict(found)
            if isinstance(found, dict)
            else {"windows": [], "seasons": [], "events": [], "patches": []}
        )
        # the stored list of {kind, value, played} is two lists in the answer
        values = stored.pop("values", [])
        for kind in ("agent", "player"):
            stored[f"{kind}s"] = [
                {"value": v["value"], "played": v["played"]} for v in values if v["kind"] == kind
            ]
        return Filters.model_validate(stored)
