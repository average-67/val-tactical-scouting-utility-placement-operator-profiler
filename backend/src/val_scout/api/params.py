from typing import Annotated

from fastapi import Path as PathParam
from fastapi import Query

from val_scout.schemas.enums import Side, Weapon

# Free text is bounded: a bad value gives 422, never a long echo or a database error.
Team = Annotated[
    str,
    PathParam(
        max_length=40,
        description="Team slug from /api/teams, e.g. cloud9. Unknown: 404.",
        examples=["cloud9"],
    ),
]
WindowKey = Annotated[
    str | None,
    Query(
        max_length=60,
        description="One window: all, a season year (2025), an event slug or a patch range "
        "(`patches-11.04-11.09`, `2025~patches-11.04-11.09`, `<event>~patches-11.04-11.09`), "
        "exactly as listed in `windows` of /api/teams/{team}/filters. Unset: the `meta` window "
        "of /filters when the team (and the opponent) has it, else the team's latest season; "
        "`scope.window` of the answer says which. Unknown: 404. The same parameter as the LoL "
        "app.",
        examples=["2025"],
    ),
]
MapQuery = Annotated[
    str | None,
    Query(
        alias="map",
        max_length=40,
        description="Map name from /api/maps; unset for all maps. Unknown: 404.",
        examples=["lotus"],
    ),
]
WeaponQuery = Annotated[
    Weapon,
    Query(
        description="The weapon the answer counts: the Operator (default), Outlaw, Marshal, "
        "Odin or Judge. Held at the end of the buy phase; the thin ones (Marshal, Odin, Judge) "
        "are often hidden.",
    ),
]
Opponent = Annotated[
    str,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams, usually our own team: required. "
        "Unknown: 404; the team itself or a team without the window: 422.",
        examples=["cloud9"],
    ),
]


SheetOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams: adds the counters aimed at it. "
        "Unset: the sheet without them. Unknown: 404; the team itself, a team without the "
        "window or a Last N window: 422.",
        examples=["cloud9"],
    ),
]


SliceOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams: the answer counts only the maps the "
        "team played against it, in `all`, a season or the meta window, on a map where they met "
        "2+ times in one event; `opponent_maps` of /filters lists them with their maps. Unset: "
        "every opponent. Unknown: 404; the team itself or a team without the window: 422; no "
        "such slice stored: 404 `no_games_in_window` with `opponent` in its params.",
        examples=["cloud9"],
    ),
]


StoredOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams. This route stores no answer per "
        "opponent: any value is refused (422 `invalid_opponent`, `reason` `not_stored`; unknown "
        "team: 404). /operator, /maps/utility, /spots and /maps/operator take it.",
        examples=["cloud9"],
    ),
]


SideQuery = Annotated[
    Side | None,
    Query(description="Keep the rows on this side (attacker or defender). Unset: both."),
]
AgentQuery = Annotated[
    str | None,
    Query(max_length=40, description="Keep the rows of this agent (lower case). Unset: all."),
]
AbilityQuery = Annotated[
    str | None,
    Query(max_length=40, description="Keep the rows of this ability (as in /spots). Unset: all."),
]
PlayerQuery = Annotated[
    str | None,
    Query(max_length=40, description="Keep the rows this player handle cast. Unset: all."),
]
