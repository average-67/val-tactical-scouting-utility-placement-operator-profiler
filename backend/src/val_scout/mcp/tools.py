from dataclasses import dataclass, field

from val_scout.schemas.enums import HistoryHow

type Prop = dict[str, object]

TEAM: Prop = {"type": "string", "description": "Team slug from list_teams."}
WINDOW: Prop = {
    "type": "string",
    "description": 'Window: "all", a season year, an event or a patch window from get_filters '
    "(seasons, events, patches).",
}
OPPONENT: Prop = {"type": "string", "description": "The other team's slug from list_teams."}
MAP: Prop = {"type": "string", "description": "Map name from list_maps."}
SPOT: Prop = {"type": "integer", "description": "Spot cell from get_spots."}
SIDE: Prop = {
    "type": "string",
    "enum": ["attacker", "defender"],
    "description": "Only rounds on this side.",
}
AGENT: Prop = {"type": "string", "description": "Only this agent."}
ABILITY: Prop = {"type": "string", "description": "Only this ability slot."}
PLAYER: Prop = {"type": "string", "description": "Only this player."}
WEAPON: Prop = {"type": "string", "description": "Only this weapon."}
KIND: Prop = {
    "type": "string",
    "enum": ["placeable", "recon", "smoke", "wall", "stall", "flash", "other"],
    "description": "Only this utility kind.",
}
ROLE: Prop = {
    "type": "string",
    "enum": ["duelist", "initiator", "controller", "sentinel"],
    "description": "Only agents in this role.",
}


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    path: str
    properties: dict[str, Prop] = field(default_factory=dict)
    required: tuple[str, ...] = ()

    def schema(self) -> dict[str, object]:
        return {
            "name": self.name,
            "description": f"{self.description} Every count comes as count of total; "
            "grey a total under 8.",
            "inputSchema": {
                "type": "object",
                "properties": self.properties,
                "required": list(self.required),
                "additionalProperties": False,
            },
        }


def _team(
    name: str,
    description: str,
    feature: str,
    extra: dict[str, Prop] | None = None,
    required: tuple[str, ...] = (),
) -> Tool:
    props = {"team": TEAM, "window": WINDOW, **(extra or {})}
    return Tool(name, description, f"/api/teams/{{team}}/{feature}", props, ("team", *required))


def _pair(name: str, description: str, feature: str) -> Tool:
    return _team(name, description, feature, {"opponent": OPPONENT}, ("opponent",))


TOOLS = (
    Tool("list_teams", "List the teams that can be scouted, with their slugs.", "/api/teams"),
    Tool("list_maps", "List the maps.", "/api/maps"),
    _team(
        "get_filters",
        "List the seasons, events, patches, maps, opponents, players and agents of one team, each "
        "with its maps.",
        "filters",
        {"map": MAP},
    ),
    _team(
        "get_history",
        "List a team's series and maps with date, opponent, result, veto and score; with "
        "opponent, their meetings. History, never a forecast.",
        "history",
        {
            "opponent": OPPONENT,
            "agent": AGENT,
            "how": {
                "type": "string",
                "enum": [how.value for how in HistoryHow],
                "description": "With agent: maps the team played it, or held `weapon` on it.",
            },
            "weapon": WEAPON,
            "map": MAP,
            "spot": SPOT,
            "ability": ABILITY,
        },
    ),
    Tool(
        "get_replay",
        "Replay a series' veto: the plan's call at each step against what the team took, with "
        "a running hit count. `series` is a key of get_history with replay true.",
        "/api/teams/{team}/replay/{series}",
        {
            "team": TEAM,
            "series": {"type": "string", "description": "A series key from get_history."},
        },
        ("team", "series"),
    ),
    Tool(
        "get_review",
        "Score a series' sheet lines on the maps it played: each line held or not, with the "
        "league's guess beside it. `series` is a key of get_history with review true.",
        "/api/teams/{team}/review/{series}",
        {
            "team": TEAM,
            "series": {"type": "string", "description": "A series key from get_history."},
        },
        ("team", "series"),
    ),
    _team("get_overview", "A team's record and map pool.", "overview"),
    _team(
        "get_matchup",
        "Compare a team with its next opponent before the series, with the chance of winning one "
        "map against it.",
        "matchup",
        {"opponent": OPPONENT, "map": MAP},
        ("opponent",),
    ),
    _team(
        "get_sheet",
        "The one-page sheet on a team, against one opponent when given.",
        "sheet",
        {"opponent": OPPONENT},
    ),
    _team("get_players", "A team's players with their agent pools.", "players", {"map": MAP}),
    _team(
        "get_habits",
        "A team's habits against the league.",
        "habits",
        {"map": MAP, "side": SIDE},
    ),
    _team("get_flags", "The calls about a team that were tested and held up.", "flags"),
    _team("get_veto", "A team's map bans and picks.", "veto"),
    _team(
        "get_veto_plan",
        "A suggested veto order against one opponent.",
        "veto/plan",
        {
            "opponent": OPPONENT,
            "gone": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Maps already out of the pool.",
            },
        },
        ("opponent",),
    ),
    _team(
        "get_counters",
        "Counters from a team's strongest habits.",
        "counters",
        {"opponent": OPPONENT},
    ),
    _team(
        "get_operator",
        "How often a team holds the Operator, on which buys and who holds it.",
        "operator",
        {
            "weapon": WEAPON,
            "opponent": OPPONENT,
            "map": MAP,
            "agent": AGENT,
            "player": PLAYER,
        },
    ),
    _team(
        "get_operator_map",
        "Where a team's Operator stands on a map, by time.",
        "maps/operator",
        {"weapon": WEAPON, "opponent": OPPONENT, "map": MAP, "side": SIDE},
    ),
    _team(
        "get_utility_map",
        "Where a team casts its utility on a map.",
        "maps/utility",
        {
            "opponent": OPPONENT,
            "map": MAP,
            "side": SIDE,
            "agent": AGENT,
            "ability": ABILITY,
            "kind": KIND,
            "role": ROLE,
        },
    ),
    _team(
        "get_spots",
        "The places a team casts the same ability most often.",
        "spots",
        {
            "opponent": OPPONENT,
            "map": MAP,
            "side": SIDE,
            "agent": AGENT,
            "ability": ABILITY,
            "player": PLAYER,
        },
    ),
    Tool(
        "get_accuracy",
        "How often each call the app makes came true, and which numbers are only a record.",
        "/api/accuracy",
    ),
)
BY_NAME = {t.name: t for t in TOOLS}
