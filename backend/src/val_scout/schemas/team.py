from pydantic import ConfigDict, Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import HealthStatus, WindowKind
from val_scout.schemas.window import Windowed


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
                    "export_version": "v7",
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
    played: int = Field(description="valid maps in the data")
    teams: int = Field(description="teams with a valid map")
    export_version: str = Field(
        description='the shape of the app database the export wrote; "" with no data'
    )


class TeamEntry(Out):
    """One team: the slug every other route takes, and its record."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "slug": "cloud9",
                    "name": "Cloud9",
                    "tag": "CLO",
                    "competition": "VCT Americas",
                    "games": 21,
                    "season": 2026,
                    "all_games": 30,
                    "series": {"count": 7, "total": 9},
                    "detail": True,
                }
            ]
        }
    )

    slug: str = Field(description="team slug, e.g. cloud9: send it back as {team}")
    name: str = Field(description="team display name")
    tag: str = Field(description="team tag for the badge, e.g. EG.GC")
    competition: str = Field(description='home league of its latest events, e.g. "VCT Americas"')
    games: int = Field(description="the team's maps in its latest season")
    season: int | None = Field(description="that latest season (year) with maps, null if none")
    all_games: int = Field(description="the team's maps over all seasons")
    series: Share = Field(description="count = series won; total = series played, over all seasons")
    detail: bool = Field(
        description="whether any of its maps has round detail; false: results and line-ups only, "
        "so /economy, /habits, /operator and /maps have nothing for it"
    )
    country: str | None = Field(default=None, description="ISO 3166 code in lower case, e.g. us")
    region: str | None = Field(
        default=None, description='where the team is from, for filters, e.g. "Brazil", "Europe"'
    )
    colour: str | None = Field(default=None, description="badge colour, #rrggbb")
    ink: str | None = Field(default=None, description="text colour on the badge, #rrggbb")
    logo: str | None = Field(
        default=None, description="path of the team's logo on this host; null: show the badge"
    )
    logo_dark: str | None = Field(
        default=None, description="path of the logo for a dark background, when it has one"
    )


class PlayerPlace(Out):
    """Where one player is from."""

    country: str | None = Field(default=None, description="ISO 3166 code in lower case, e.g. br")
    region: str | None = Field(
        default=None, description='where the player is from, for filters, e.g. "Brazil", "Europe"'
    )


class PlayerPlacesOut(Out):
    """Players' countries and regions: handle -> place."""

    source: str = Field(description="where the places come from, with its licence")
    fetched: str = Field(description="date of the snapshot, YYYY-MM-DD")
    players: dict[str, PlayerPlace] = Field(
        description="player handle in lower case -> country and region; a player without either "
        "is left out"
    )


class ValueEntry(Out):
    """One agent or player the team has maps with."""

    value: str = Field(description="send it back as `agent` or `player`")
    played: int = Field(description="the team's maps with this value")


class WindowEntry(Out):
    """One window value (`all`, a season year, an event slug or a patch range), with the team's
    maps in it."""

    value: str = Field(description="send it back as `window`")
    played: int = Field(description="the team's maps in the window (on the map, when given)")
    detail: int = Field(
        description="of `played`, the maps with round detail (GRID); the rest are result-only "
        "(Open Access) and count in no Operator, utility or spots figure"
    )
    kind: WindowKind = Field(description="what the window is; `meta` is the default patch range")
    also: list[str] = Field(
        default=[],
        description="the other `window` keys that name exactly the same maps (e.g. a season or "
        "event with a patch range whose maps equal a bare range, the meta window or a season); "
        "every team route accepts them and answers as this window. Show one entry, not each key.",
    )
    first: str | None = Field(
        description="Date (YYYY-MM-DD) of the team's earliest map in the window; null when no map "
        "of it has a start time."
    )
    last: str | None = Field(
        description="Date (YYYY-MM-DD) of the team's latest map in the window; null as `first`."
    )


class PatchEntry(Out):
    """One patch the team played, with its maps."""

    patch: str = Field(description="the patch, e.g. 11.04: a start or end of a patch range")
    played: int = Field(description="the team's maps on this patch (on the map, when given)")
    seasons: list[str] = Field(
        description="the season window keys the team has maps on this patch in (on the map, when "
        "given); show a patch only under the season picked"
    )
    events: list[str] = Field(description="the same for the event window keys (the tournaments)")


class OpponentMapEntry(Out):
    """One map the team played against an opponent in the window."""

    map: str = Field(description="Map name: send it back as `map` with `opponent`.")
    played: int = Field(description="The team's maps on it against the opponent.")
    detail: int = Field(default=0, description="Those the `opponent` cut can count.")


class OpponentEntry(Out):
    """An opponent met in the window, and the maps the team played against it."""

    team: str = Field(description="The opponent's slug: send it back as `opponent`.")
    played: int = Field(
        description="The team's maps against it in the window (on `map`, when given)."
    )
    detail: int = Field(default=0, description="Those the `opponent` cut can count.")
    by_map: list[OpponentMapEntry] = Field(description="The maps against it, by name.")


class Filters(Windowed):
    """The values the team's filters can take, with the maps behind each."""

    agents: list[ValueEntry] = Field(
        default=[],
        description="the agents the team played (on the map, when given), most maps first",
    )
    players: list[ValueEntry] = Field(
        default=[], description="the players (on the map, when given), most maps first"
    )
    windows: list[WindowEntry] = Field(
        description="every valid `window` value: all, seasons, events and the served patch "
        "ranges (`patches-<a>-<b>`, `<season>~patches-<a>-<b>`, `<event>~patches-<a>-<b>`), "
        "most maps first; send nothing else"
    )
    seasons: list[WindowEntry] = Field(description="the season windows with their maps")
    events: list[WindowEntry] = Field(description="the event windows with their maps")
    patches: list[PatchEntry] = Field(description="the patches the team played, oldest first")
    unavailable: list[WindowEntry] = Field(
        default=[],
        description="patch ranges between two patches the team played that have 2+ maps but are "
        "not served (the export serves a bounded set of ranges); a request for one is a 404 "
        "`window_not_found`. Empty on a map.",
    )
    opponents: list[OpponentEntry] = Field(
        default=[],
        description="The opponents met in the window asked (else the default one), with the "
        "team's maps against each (on `map` when given).",
    )
    meta: WindowEntry | None = Field(
        default=None,
        description='the meta window, e.g. "patches-12.07-12.09": the team\'s latest patches '
        "until 5 maps; the default window of every team route; none under 5 maps",
    )


class ValueGames(Out):
    """One value a filter takes, with the team's maps it keeps."""

    value: str = Field(description="Send it back as `window`, `map`, `agent` or `player`.")
    games: int = Field(description="The team's maps with it (in `window`, on `map` when given).")


class OpponentGames(Out):
    """An opponent met in the window, and the maps the team played against it."""

    value: str = Field(description="The opponent's slug: send it back as `opponent`.")
    games: int = Field(
        description="Every map the team played against it (on `map`, when given), as /history "
        "lists them."
    )
    detail: int = Field(
        description="Those with round detail, which the `opponent` cut counts; 0: `opponent` "
        "answers 404 or 422 here."
    )
    by_map: list[ValueGames] = Field(
        description="The maps the cut answers: /operator, /maps/operator, /maps/utility and "
        "/spots give 200 on each with this `opponent`; `games` counts every map there."
    )


class FiltersOut(Windowed):
    """The values the filters of one team take."""

    seasons: list[ValueGames] = Field(description="Seasons (`window`), most maps first.")
    events: list[ValueGames] = Field(
        description="Events (`window`, the event slug), most maps first."
    )
    patches: list[ValueGames] = Field(
        description='Patches the team played, oldest first, e.g. "11.04": the ends of a patch '
        'range `window` such as "patches-11.04-11.09".'
    )
    ranges: list[str] = Field(
        description="Every patch-range `window` the routes answer for this team, bare "
        '("patches-11.04-11.09") or inside a season or event ("2025~patches-11.04-11.09"), with '
        "the other keys of the same maps; with `map`, those with a map on it. A range not listed "
        "without `map` is 404 `window_not_found`."
    )
    maps: list[ValueGames] = Field(
        description="The maps the team played in `window` (`map`), most maps first; only the "
        "one asked with `map`."
    )
    agents: list[ValueGames] = Field(
        description="The agents the team played (`agent`: a row filter), most maps first."
    )
    players: list[ValueGames] = Field(
        description="The players (`player`: a row filter), most maps first."
    )
    opponents: list[OpponentGames] = Field(
        description="The teams met in `window`, with the team's maps against each; `opponent` "
        "answers 200 for those with `detail`."
    )
