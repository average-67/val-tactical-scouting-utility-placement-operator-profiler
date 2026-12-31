import json
import re
from collections import defaultdict
from typing import TYPE_CHECKING, Any

from grid_loader.read.names import league_of, season_of, slug
from grid_loader.rows.identity import NOBODY
from grid_loader.rows.tables import (
    AbilityRow,
    AgentRow,
    LeagueRow,
    MapRow,
    PatchRow,
    PlayerRow,
    TeamRow,
    TournamentRow,
    WeaponRow,
)
from grid_loader.settings import DATA

if TYPE_CHECKING:
    from collections.abc import Iterable

    from grid_loader.read.models import Game
    from grid_loader.rows.identity import SeenTeam
    from grid_loader.rows.matches import Match
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows

SEASON_STARTS_IN = 11


def profiles(name: str) -> dict[str, Any]:
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def leagues() -> dict[str, dict[str, Any]]:
    return profiles("leagues")["leagues"]


def weapon_kinds() -> dict[str, str]:
    return {slug: weapon["kind"] for slug, weapon in profiles("weapons")["weapons"].items()}


def team_rows(teams: dict[str, SeenTeam], ids: dict[str, int]) -> list[TeamRow]:
    known = profiles("teams")["teams"]
    names: dict[int, str] = {}
    tracked = {ids[t.grid_id] for t in teams.values() if t.is_tracked}
    for team in sorted(teams.values(), key=lambda t: t.grid_id):
        names.setdefault(ids[team.grid_id], team.name)
    rows = []
    for number, address, name in _addresses(names, "team"):
        profile = known.get(slug(name), {})
        rows.append(
            TeamRow(
                id=number,
                slug=address,
                name=name,
                short_name=profile.get("tag") or name[:4].upper(),
                country_code=profile.get("country"),
                region=profile.get("region"),
                main_colour=profile.get("colour"),
                is_tracked=number in tracked,
            )
        )
    return rows


def player_rows(games: list[Game], ids: dict[str, int]) -> list[PlayerRow]:
    known = profiles("players")["players"]
    names: dict[int, str] = {}
    for game in sorted(games, key=lambda g: g.started_at):
        for player in game.players:
            number = ids[player.grid_id]
            if player.name and player.name != NOBODY:
                names[number] = player.name
            names.setdefault(number, NOBODY)
    rows = []
    for number, address, name in _addresses(names, "player"):
        profile = known.get(name.lower(), {})
        country, region = profile.get("country"), profile.get("region")
        rows.append(PlayerRow(number, address, name, country, region))
    return rows


def league_rows(ids: dict[str, int], used: set[str]) -> list[LeagueRow]:
    known = leagues()
    rows = []
    for league in sorted(used):
        profile = known.get(league, {})
        name = profile.get("name", league)
        region, is_international = profile.get("region"), profile.get("is_international", False)
        rows.append(LeagueRow(ids[league], slug(name), name, region, is_international))
    return rows


def tournament_rows(
    matches: Iterable[Match], ids: dict[str, int], league_ids: dict[str, int]
) -> list[TournamentRow]:
    known = leagues()
    started: dict[str, int] = {}
    for match in matches:
        season = match.started_at.year + (match.started_at.month >= SEASON_STARTS_IN)
        started[match.event] = min(started.get(match.event, season), season)
    rows = []
    for event, season in started.items():
        league = league_of(event)
        profile = known.get(league, {})
        shown = profile.get("name", league)
        name = re.sub(r"\s*\b20\d\d\b", "", event.split(" - ", 1)[-1]).strip() or shown
        year = season_of(event) or season
        rows.append(
            TournamentRow(
                id=ids[event],
                league_id=league_ids[league],
                slug=slug(f"{shown} {'' if name == shown else name} {year}"),
                name=name,
                year=year,
                tier=profile.get("tier"),
                tier_type="qualifier" if "Qualifier" in name else "main",
            )
        )
    return rows


def patch_rows(games: list[Game]) -> list[PatchRow]:
    rows = []
    for version in sorted({g.patch for g in games if g.patch}):
        major, minor = map(int, version.split("."))
        rows.append(PatchRow(patch_id(version), major, minor, version, version))
    return rows


def patch_id(version: str) -> int:
    major, minor = map(int, version.split("."))
    return major * 100 + minor


def catalog_rows(ids: Ids) -> Rows:
    maps = profiles("maps")["maps"]
    agents = profiles("agents")["agents"]
    abilities = profiles("abilities")["abilities"]
    weapons = profiles("weapons")["weapons"]
    return {
        MapRow: [
            MapRow(ids.maps[key], key, m["name"], round(abs(1 / m["x_mult"]) / 100, 1))
            for key, m in maps.items()
        ],
        AgentRow: [
            AgentRow(ids.agents[key], key, a["name"], a["role"]) for key, a in agents.items()
        ],
        AbilityRow: [
            AbilityRow(
                ids.abilities[key], ids.agents.get(a["agent"]), key, a["name"], a["slot"], a["kind"]
            )
            for key, a in abilities.items()
        ],
        WeaponRow: [
            WeaponRow(ids.weapons[key], key, w["name"], w["kind"], w["price"])
            for key, w in weapons.items()
        ],
    }


def _addresses(names: dict[int, str], kind: str) -> Iterable[tuple[int, str, str]]:
    seen: dict[str, int] = defaultdict(int)
    for number, name in sorted(names.items()):
        address = slug(name) or f"{kind}-{number}"
        seen[address] += 1
        yield number, address if seen[address] == 1 else f"{address}-{seen[address]}", name
