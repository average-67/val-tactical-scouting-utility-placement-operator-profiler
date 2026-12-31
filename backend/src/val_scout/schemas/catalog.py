from pydantic import Field

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import HealthStatus
from val_scout.schemas.window import Windowed


class HealthOut(Out):
    """Whether the API has data, up to which event and over how much."""

    status: HealthStatus = Field(
        description='"ok" when the database holds maps, "no_data" when it holds none.'
    )
    data_cut: str = Field(
        description="The event of the latest map in the data, a window label (never a date): "
        'every answer counts maps up to it; "" with no data.'
    )
    teams: int = Field(description="Teams available to scout, as listed by /api/teams.")
    played: int = Field(description="Valid maps in the data, all leagues.")


class TeamEntry(Out):
    """One team with maps before the data cut: the slug every other route takes."""

    slug: str = Field(
        description='Name slug, lower case with hyphens, e.g. "example-esports": send it back as '
        "{team}."
    )
    name: str = Field(description="Display name.")
    tag: str = Field(
        description='Team tag for the badge, e.g. "EG.GC"; empty when no source has one.'
    )
    competition: str = Field(description='Home league of its latest maps, e.g. "VCT Americas".')
    games: int = Field(description="The team's maps in its latest season.")
    season: int | None = Field(description="That latest season (year) with maps, null if none.")
    all_games: int = Field(description="The team's maps over all seasons.")
    series: Share = Field(
        description="count = series won (more maps won than lost); total = series played, over "
        "all seasons."
    )
    detail: bool = Field(
        description="Whether any of its maps has round detail; false: results and line-ups only, "
        "so /spike, /operator, /spots and /maps have nothing for it."
    )
    country: str | None = Field(default=None, description="ISO 3166 code in lower case, e.g. us.")
    region: str | None = Field(
        default=None, description='Where the team is from, for filters, e.g. "Brazil", "Europe".'
    )
    colour: str | None = Field(default=None, description="Badge colour, #rrggbb.")
    ink: str | None = Field(default=None, description="Text colour on the badge, #rrggbb.")
    logo: str | None = Field(
        default=None, description="Address of the team's logo; null: show the badge."
    )
    logo_dark: str | None = Field(
        default=None, description="Address of the logo for a dark background, when it has one."
    )


class PlayerPlace(Out):
    """Where one player is from."""

    country: str | None = Field(default=None, description="ISO 3166 code in lower case, e.g. br.")
    region: str | None = Field(
        default=None, description='Where the player is from, for filters, e.g. "Brazil", "Europe".'
    )


class PlayerPlacesOut(Out):
    """Players' countries and regions: handle -> place."""

    source: str = Field(description="Where the places come from, with its licence.")
    players: dict[str, PlayerPlace] = Field(
        description="Player handle in lower case -> country and region; a player without either "
        "is left out."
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
        "answers 404 here."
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
        description="Every patch-range `window` the routes answer for this team, from one patch it "
        'played to another, bare ("patches-11.04-11.09") or inside a season or an event '
        '("2025~patches-11.04-11.09"); with `map`, those between the patches it played the map '
        "on. A range not listed without `map` is 404 `window_not_found`."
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
