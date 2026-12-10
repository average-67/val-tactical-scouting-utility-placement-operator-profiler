from pydantic import ConfigDict, Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import example, rated
from val_scout.schemas.enums import HealthStatus, Unit


class HealthOut(Out):
    """Whether the API has data, up to which event, over how much, and from which export."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "status": "ok",
                    "data_cut": "Game Changers NA - Split 2 2026",
                    "maps": 1881,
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
    maps: int = Field(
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
                    "league": "VCT Americas",
                    "games": 30,
                    "wins": 17,
                    "series": example(7, 9, Unit.series),
                }
            ]
        }
    )

    slug: str = Field(description="team slug, e.g. cloud9: send it back as {team}")
    name: str = Field(description="team display name")
    tag: str = Field(description="initials for the badge")
    league: str = Field(description='league of its latest event, e.g. "VCT Americas"')
    games: int = Field(description="maps played in published units")
    wins: int = Field(description="maps won, of `games`")
    series: Rate = Field(description=rated("x of n series: series won, of series played"))


class FilterEntry(Out):
    """One value a filter can take, with the games behind it."""

    kind: str = Field(description="agent | player")
    value: str = Field(description="send it back as the query parameter named by `kind`")
    games: int = Field(description="the team's maps with this value: 2 or more")


class WindowEntry(Out):
    """One window value (`all`, a season year, a patch range or an event slug), with the team's
    games in it."""

    value: str = Field(description="send it back as `window`")
    games: int = Field(
        description="the team's maps in the window (on the map, when given): 2 or more"
    )


class Filters(Out):
    """The values the team's filters can take, with the games behind each."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "values": [{"kind": "agent", "value": "omen", "games": 12}],
                    "windows": [
                        {"value": "all", "games": 30},
                        {"value": "2025", "games": 30},
                        {"value": "example-event-2025", "games": 9},
                    ],
                }
            ]
        }
    )

    values: list[FilterEntry] = Field(
        description="patch, comp, agent and player values, by kind then most maps"
    )
    windows: list[WindowEntry] = Field(description="the valid `window` values, most maps first")
    meta: WindowEntry | None = Field(
        default=None,
        description='the meta window, e.g. "patches-12.07-12.09": the team\'s latest patches '
        "until 5 maps, every team's maps on those patches; the default window of players, veto, "
        "habits, matchup and sheet; none under 5 maps",
    )
