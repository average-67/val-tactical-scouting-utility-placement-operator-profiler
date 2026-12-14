from pydantic import ConfigDict, Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import example, rated
from val_scout.schemas.enums import HealthStatus, Side, Unit, Weapon, WindowKind
from val_scout.schemas.scope import Scoped


class HealthOut(Out):
    """Whether the API has data, up to which event, over how much, and from which export."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "status": "ok",
                    "data_cut": "Game Changers NA - Split 2 2026",
                    "played": 1881,
                    "teams": 146,
                    "export_version": "7",
                }
            ]
        }
    )

    status: HealthStatus = Field(
        description='"ok" when the app database holds an export, "no_data" when it holds none'
    )
    data_cut: str = Field(
        description="the latest event in the data, a window label (never a date): every answer "
        'counts games up to it; "" with no data'
    )
    played: int = Field(
        description="maps in published units (a team on a map in an event with 2+ maps)"
    )
    teams: int = Field(description="teams with a published unit")
    export_version: str = Field(
        description='the shape of the app database the export wrote; "" with no data'
    )


class TeamEntry(Out):
    """One team with a published unit: the slug every other route takes, and its record."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "slug": "cloud9",
                    "name": "Cloud9",
                    "tag": "CLO",
                    "competition": "VCT Americas",
                    "played": 30,
                    "wins": 17,
                    "series": example(7, 9, Unit.series),
                }
            ]
        }
    )

    slug: str = Field(description="team slug, e.g. cloud9: send it back as {team}")
    name: str = Field(description="team display name")
    tag: str = Field(description="initials for the badge")
    competition: str = Field(description='league of its latest event, e.g. "VCT Americas"')
    played: int = Field(description="maps played in published units")
    wins: int = Field(description="maps won, of `played`")
    series: Rate = Field(description=rated("x of n series: series won, of series played"))


class ValueEntry(Out):
    """One agent or player the team has maps with."""

    value: str = Field(description="send it back as `agent` or `player`")
    played: int = Field(description="the team's maps with this value: 2 or more")


class SideEntry(Out):
    """One side the team's habits and Operator layers answer for."""

    value: Side = Field(description="send it back as `side`")
    played: int = Field(
        description="the team's maps in the window (on the map, when given): every map has both "
        "sides"
    )


class SliceEntry(Out):
    """One slice of the window per series: in VALORANT a map."""

    value: str = Field(description="a map name, send it back as `map`")
    played: int = Field(description="the team's maps on it in the window: 2 or more")


class WeaponEntry(Out):
    """One weapon `/operator` answers for."""

    value: Weapon = Field(description="send it back as `weapon`")
    held: Rate = Field(
        description="x = rounds a player held it at the end of the buy phase; n = the team's "
        "rounds, in the window (on the map, when given); hidden when a side is"
    )
    holders: bool = Field(
        description="True: `/operator` takes `agent` and `player` for it (the Operator, Outlaw "
        "and Judge); False: 422"
    )


class WindowEntry(Out):
    """One window value (`all`, a season year, an event slug or a patch range), with the team's
    maps in it."""

    value: str = Field(description="send it back as `window`")
    played: int = Field(
        description="the team's maps in the window (on the map, when given): 2 or more"
    )
    kind: WindowKind = Field(description="what the window is; `meta` is the default patch range")
    also: list[str] = Field(
        default=[],
        description="the other `window` keys that name exactly the same maps (e.g. a season or "
        "event with a patch range whose maps equal a bare range, the meta window or a season); "
        "every team route accepts them and answers as this window. Show one entry, not each key.",
    )


class PatchEntry(Out):
    """One patch the team played, with its maps."""

    patch: str = Field(description="the patch, e.g. 11.04: a start or end of a patch range")
    played: int = Field(description="the team's maps on this patch (on the map, when given): 2+")
    seasons: list[str] = Field(
        default=[],
        description="the season window keys the team has maps on this patch in (on the map, when "
        "given); show a patch only under the season picked",
    )
    events: list[str] = Field(
        default=[], description="the same for the event window keys (the tournaments)"
    )


class OpponentMapEntry(Out):
    """One map the team played against an opponent in the window."""

    map: str = Field(description="Map name: send it back as `map` with `opponent`.")
    played: int | None = Field(
        description="The team's maps on it against the opponent: 2 or more; null when hidden "
        "(the window's other maps there would be one map)."
    )


class OpponentEntry(Out):
    """An opponent with a stored slice in the window, and the maps the team played against it."""

    team: str = Field(description="The opponent's slug: send it back as `opponent`.")
    played: int | None = Field(
        description="The team's maps against it in the window (on `map`, when given): 2 or more; "
        "null when hidden (the maps left in the window would be one map)."
    )
    by_map: list[OpponentMapEntry] = Field(
        description="The maps against it, by name: /operator, /maps/operator, /maps/utility "
        "and /spots answer 200 on each with this `opponent`."
    )


class TeamMapsEntry(Out):
    """Another team with maps in the window: one the head to head accepts as `opponent`."""

    team: str = Field(description="The team's slug: send it back as `opponent`.")
    played: int | None = Field(
        description="Its maps in the window (2 or more, as its own /filters lists them); null "
        "when hidden."
    )


class Filters(Scoped):
    """The values the team's filters can take, with the maps behind each."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "agents": [{"value": "omen", "played": 12}],
                    "windows": [
                        {"value": "all", "played": 30},
                        {"value": "2025", "played": 30},
                        {"value": "example-event-2025", "played": 9},
                    ],
                }
            ]
        }
    )

    agents: list[ValueEntry] = Field(
        default=[],
        description="the agents the team played (on the map, when given), most maps first",
    )
    players: list[ValueEntry] = Field(
        default=[], description="the players with 2+ maps (on the map, when given), most maps first"
    )
    sides: list[SideEntry] = Field(
        default=[],
        description="the sides `/habits` and `/maps/operator` answer for in the window: attacker "
        "then defender; empty without maps",
    )
    slices: list[SliceEntry] = Field(
        default=[],
        description="the maps the team played 2+ times in the window (only the one asked, with "
        "`map`), most maps first: the per-series slice of this app; the League app lists "
        "`game_numbers` under the same key",
    )
    weapons: list[WeaponEntry] = Field(
        default=[],
        description="the weapons `/operator` has an answer for in the window (and on the map), "
        "in `Weapon` order; one not listed is 404",
    )
    windows: list[WindowEntry] = Field(
        description="every valid `window` value: all, seasons, events and the served patch "
        "ranges (`patches-<a>-<b>`, `<season>~patches-<a>-<b>`, `<event>~patches-<a>-<b>`) and the "
        "last-N windows (`last-5`, `last-10`, `last-20`: the team's most recent N maps, kind "
        "`last`), most maps first; send nothing else"
    )
    seasons: list[WindowEntry] = Field(default=[], description="the season windows with their maps")
    events: list[WindowEntry] = Field(default=[], description="the event windows with their maps")
    patches: list[PatchEntry] = Field(
        default=[], description="the patches the team played with 2+ maps, oldest first"
    )
    unavailable: list[WindowEntry] = Field(
        default=[],
        description="patch ranges between two patches the team played that have 2+ maps but are "
        "not served (their ends would let two answers differ by one map), and last-N windows "
        "(`kind` last, `maps` is N) the floor drops; a request for one is a 404 "
        "`window_not_found`. Empty on a map.",
    )
    opponents: list[OpponentEntry] = Field(
        default=[],
        description="The opponents that have a stored slice of the Operator, its timing and the "
        "utility map in the window asked (else the default one), with the team's maps against "
        "each (on `map` when given): every one listed answers 200 on /operator with that "
        "`opponent`, one not listed answers 404 or 422. Grey out the others.",
    )
    teams_with_maps: list[TeamMapsEntry] = Field(
        default=[],
        description="Head to head: every other team with maps in the window asked (else the "
        "default one), most maps first; /matchup, /sheet and /veto/plan accept these as "
        "`opponent` there and refuse the others (422). Grey out a team not listed. Empty in a "
        "Last N window.",
    )
    meta: WindowEntry | None = Field(
        default=None,
        description='the meta window, e.g. "patches-12.07-12.09": the team\'s latest patches '
        "until 5 maps, every team's maps on those patches; the default window of every team "
        "route; none under 5 maps",
    )
