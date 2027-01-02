from typing import Annotated

from fastapi import Path as PathParam
from fastapi import Query

from val_scout.schemas.enums import Gun, HistoryHow, Kind, Role, Side, Weapon

Team = Annotated[
    str,
    PathParam(
        max_length=40,
        description="Team slug from /api/teams, e.g. cloud9. Unknown: 404.",
        examples=["cloud9"],
    ),
]
SeriesKey = Annotated[
    str,
    PathParam(
        max_length=80,
        description="A series key from /history, `date-team-team`. Unknown: 404.",
        examples=["2025-03-01-cloud9-sentinels"],
    ),
]
WindowKey = Annotated[
    str | None,
    Query(
        max_length=1000,
        description="Which games count: `all` (the default), a season (`2026`), an event slug, or "
        "several of them with a comma (`2025,2026`): a game counts when it is in one of them. A "
        "patch range narrows that (`2026~patches-11.04-11.09`) or stands alone "
        "(`patches-11.04-11.09`). The values are `seasons`, `events` and `patches` of "
        "/api/teams/{team}/filters. Unknown: 404 `window_not_found`; no game in it: 404 "
        "`no_games_in_window`.",
        examples=["2026", "2025,2026"],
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
        "often rest on few rounds.",
    ),
]
GunQuery = Annotated[
    Gun | None,
    Query(
        description="The gun in hand at the end of the buy phase; unset for every gun. A player "
        "with only a sidearm counts in the answer for every gun alone.",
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
        "window: 422.",
        examples=["cloud9"],
    ),
]


SliceOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams: the answer counts only the maps the "
        "team played against it; `opponents` of /filters lists them with their maps. Unset: "
        "every opponent. Unknown: 404; the team itself or a team without the window: "
        "422; no map against it: 404 `no_games_in_window` with `opponent` in its params.",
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
KindQuery = Annotated[
    Kind | None,
    Query(description="Keep the rows of this utility kind (as `cls` in /spots). Unset: all."),
]
RoleQuery = Annotated[
    Role | None,
    Query(description="Keep the rows of agents in this role. Unset: all."),
]
PlayerQuery = Annotated[
    str | None,
    Query(max_length=40, description="Keep the rows this player handle cast. Unset: all."),
]
GoneQuery = Annotated[
    list[str] | None,
    Query(
        max_length=20,
        description="Maps taken in the veto so far, in order: `gone=bind&gone=haven`; the plan "
        "starts at the step after them and names none (the what-if of /veto `after[].gone`). "
        "Map names from /api/maps; "
        "unknown: 404 `map_not_found`.",
        examples=[["bind"]],
    ),
]


SpotQuery = Annotated[
    int | None,
    Query(
        ge=0,
        description="Keep the maps with a cast at this spot (its `cell` in /spots, with "
        "`ability` when given): the spot's `games`, up to 20 newest. Needs `map`. Unset: all.",
    ),
]
HistoryHowCut = Annotated[
    HistoryHow | None,
    Query(
        description="With `agent`: only maps where the team did this with it. `played`: one of its "
        "players was on the agent; `held`: he held `weapon` at the end of a buy phase, the maps "
        "`last_holder` of /operator counts."
    ),
]
HistoryWeapon = Annotated[
    Weapon | None, Query(description="With `how=held`: the weapon held. Unset: the Operator.")
]
HistoryOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="Keep only the series against this team (its slug from /api/teams). Unset: "
        "every opponent. Unknown: 404; the team itself: 422. No meeting: an empty list.",
        examples=["cloud9"],
    ),
]
