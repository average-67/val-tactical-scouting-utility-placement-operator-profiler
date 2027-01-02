from pydantic import Field

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.common import LastTime
from val_scout.schemas.enums import BuyKind, Side
from val_scout.schemas.window import Windowed


class Fights(Out):
    """A player's fights over some rounds. A record, not a forecast."""

    rounds: int = Field(description="Rounds played.")
    kills: int = Field(description="Players of the other team they killed.")
    deaths: int = Field(description="Times they were killed.")
    assists: int = Field(
        description="Players of the other team they hit in the round before a teammate killed them "
        "(damage only: the data has no flash or ability assists)."
    )
    damage: int = Field(description="Damage they dealt to the other team.")
    head: Share = Field(
        description="count = their hits on the head; total = their hits on head, body or legs."
    )
    first_kills: Share = Field(
        description="count = rounds they made the round's first kill (after the buy phase); total "
        "= `rounds`."
    )
    first_deaths: Share = Field(
        description="count = rounds they were the round's first death; total = `rounds`."
    )
    kast: Share = Field(
        description="count = rounds they killed, assisted, survived or were traded in (a teammate "
        "killed their killer within 5 s); total = `rounds`."
    )
    survived: Share = Field(description="count = rounds they were not killed in; total = `rounds`.")
    clutches: Share = Field(
        description="count = rounds won after they were the last of their team alive against one "
        "or more players; total = such rounds."
    )


class AgentRate(Out):
    """One agent of a player's pool in the window."""

    agent: str = Field(description="Agent name.")
    games: Share = Field(description="count = the player's maps on it; total = the player's maps.")
    won: Share = Field(description="count = those maps won; total = the player's maps on it.")
    kills: int = Field(description="Their kills on it, over the same maps.")
    deaths: int = Field(description="Their deaths on it.")


class SideFights(Out):
    """A player's fights on one side."""

    side: Side = Field(description="The side.")
    fights: Fights = Field(description="Their fights on that side.")


class MapFights(Out):
    """A player's record on one map."""

    map: str = Field(description="Map name.")
    won: Share = Field(description="count = their maps on it won; total = their maps on it.")
    agent: str | None = Field(description="Their most played agent on it (ties by name).")
    agent_maps: int = Field(description="Their maps on it on `agent`.")
    kills: int = Field(description="Their kills on it.")
    deaths: int = Field(description="Their deaths on it.")
    site: str | None = Field(
        description="The site they stood nearest 20 s into their defence rounds most often; null "
        "without a position sample.",
    )
    site_rounds: Share | None = Field(
        description="count = defence rounds they stood nearest `site`; total = their defence "
        "rounds with a position sample.",
    )


class WeaponKills(Out):
    """The kills a player made with one weapon."""

    weapon: str = Field(description="Weapon name; `ability` for kills by an ability.")
    kills: Share = Field(description="count = their kills with it; total = all their kills.")


class Trade(Out):
    """How often one teammate traded a player's deaths."""

    teammate: str = Field(description="The teammate's handle.")
    traded: Share = Field(
        description="count = their deaths this teammate traded (killed their killer within 5 s); "
        "total = their deaths."
    )


class GunPick(Out):
    """How often a player buys one gun of a kind."""

    kind: str = Field(
        description="`rifle`: Vandal or Phantom, over rounds they held either; `pistol`: the best "
        "pistol they held in pistol rounds; `sniper`: a sniper rifle, over all their rounds."
    )
    weapon: str = Field(description="Weapon name.")
    rounds: Share = Field(
        description="count = rounds they held it; total = their rounds with a gun of that kind."
    )


class Lurk(Out):
    """How often a player stands far from the rest of the attack, and where."""

    rounds: Share = Field(
        description="count = attack rounds they stood 30 m or more from the mean of the other "
        "attackers alive, at 20, 40 or 60 s into the round (4 or more alive); total = their attack "
        "rounds with such a sample. A record, not a forecast."
    )
    map: str | None = Field(description="Map of the top place; null when they never lurked.")
    callout: str | None = Field(
        description="Game place name nearest where they most often first stood that far out, with "
        "`map`; null when they never lurked or the place is off the map."
    )


class ClutchKind(Out):
    """Clutches against a number of enemies."""

    against: int = Field(
        description="Enemies alive when they became their team's last player: 1 to 5."
    )
    won: Share = Field(description="count = those rounds won; total = those rounds.")


class KindUse(Out):
    """One kind of utility: what was used and what was left."""

    kind: str = Field(
        description="Utility class: placeable | recon | smoke | wall | stall | flash | ultimate "
        "| other."
    )
    used: int = Field(
        description="Casts, buy phase included; for `ultimate`, the rounds a player used one in, "
        "added up over the players."
    )
    unused: int = Field(
        description="Charges still in hand when a round ended, of players alive or dead, added up "
        "over the rounds: a charge kept for the next round counts again there."
    )


class UtilityUse(Out):
    """Utility used and left over, by kind. A record, not a forecast."""

    maps: int = Field(description="Maps with round detail these numbers were counted on.")
    kinds: list[KindUse] = Field(
        description="In class order; a kind neither used nor left is absent. Movement abilities, "
        "Astra's stars, Chamber's pistol and Reyna's Dismiss are not counted."
    )


class Multikill(Out):
    """Rounds in which the player made this many kills."""

    kills: int = Field(description="Kills in the round: 2 to 5.")
    rounds: Share = Field(
        description="count = rounds with exactly that many kills; total = their rounds."
    )


class Totals(Out):
    """What a player did over every map of the slice, with round detail or not."""

    maps: int = Field(description="Their maps for the team.")
    kills: int = Field(description="Their kills in them.")
    deaths: int = Field(description="Their deaths.")
    assists: int = Field(description="Their assists, as the game counts them.")
    orbs: int = Field(description="Ultimate orbs they took.")
    rounds: int = Field(description="Rounds they played.")
    survived: Share = Field(description="count = rounds they were not killed in; total = `rounds`.")
    multikills: list[Multikill] = Field(
        description="Rounds with 2, 3, 4 and 5 kills, always the four."
    )
    plants: Share = Field(description="count = spikes they planted; total = their attack rounds.")
    defuses: Share = Field(description="count = spikes they defused; total = their defense rounds.")


class AssistPair(Out):
    """How often one player of the lineup helps another to a kill."""

    killer: str = Field(description="Who got the kill.")
    assister: str = Field(description="Who helped, as the game counts assists.")
    kills: Share = Field(
        description="count = kills with this help; total = the killer's kills in these maps."
    )


class EventFights(Out):
    """A player's record at one event."""

    event: str = Field(description="Event name.")
    won: Share = Field(description="count = maps won; total = the player's maps there.")
    kills: int = Field(description="Their kills there.")
    deaths: int = Field(description="Their deaths there.")
    rounds: int = Field(description="Their rounds there on maps with round detail.")
    damage: int = Field(description="Damage they dealt to the other team in those rounds.")


class Player(Out):
    """One player of the team with their agent pool in the window."""

    name: str = Field(description="Player handle, the `player` filter value.")
    played: Share = Field(
        description="count = the player's maps for the team; total = the team's maps."
    )
    agents: list[AgentRate] = Field(
        description="Without `map`: most maps first (ties by name). With `map`: ranked by the "
        "player's last 20 maps (of any map, in the window) played on it, then most maps on it "
        "(ties by name); count and total are the maps on that map in the window, not the last 20."
    )
    before: list[AgentRate] = Field(
        description="A player with at least as many maps for other teams before they joined as for "
        "this one: their agents with them, most maps first (history, never a forecast), on `map` "
        "when given, over every event. Empty for every other player."
    )
    before_teams: list[str] = Field(description="The teams of `before`, by slug, the latest first.")
    totals: Totals = Field(description="Their numbers over every map of the slice.")
    operator_survival: Share | None = Field(
        description="Over every map of the window; null with `map` or when they never held the "
        "Operator: count = rounds they were not killed in; total = rounds they held the Operator "
        "at the end of the buy phase."
    )
    lurks: Lurk | None = Field(
        description="Null when no attack round of theirs has a position sample."
    )
    league_operator_survival: Share | None = Field(
        description="The same over the players of the window's games the team did not play; null "
        "without any round."
    )
    fights: Fights | None = Field(
        description="Their fights in the maps with round detail; null without one."
    )
    sides: list[SideFights] = Field(description="Their fights per side, attack first.")
    maps: list[MapFights] = Field(
        description="Per map, most maps first (ties by name), with round detail or not; with "
        "`map` that map alone.",
    )
    events: list[EventFights] = Field(
        default=[], description="Per event, in the order they first played there, the latest last."
    )
    weapon_kills: list[WeaponKills] = Field(
        description="Their kills by weapon over every map of the slice, with round detail or not, "
        "most first (ties by name)."
    )
    guns: list[GunPick] = Field(description="Rifle, pistol, then sniper picks, most rounds first.")
    clutches: list[ClutchKind] = Field(
        description="1v1 to 1v5, only those they played; empty without round detail."
    )


class GunWin(Out):
    """One gun the team's players held at the end of the buy, and how those rounds went."""

    weapon: str = Field(
        description="The primary gun (full buys), the sidearm (pistol rounds), or the primary gun, "
        "else the sidearm (half buys)."
    )
    buy: BuyKind = Field(description="full, half or pistol.")
    held: Share = Field(
        description="count = player-rounds holding it; total = the team's player-rounds with "
        "this buy."
    )
    won: Share = Field(description="count = of `held`, the rounds the team won; total = `held`.")
    league_held: Share = Field(description="`held` over the games the team did not play.")
    league_won: Share = Field(description="`won` over the games the team did not play.")


class NextAgent(Out):
    """The agent we expect one player of the team's latest five to take on the map next."""

    player: str = Field(description="Player handle.")
    agent: str = Field(
        description="The agent called: their own of the team's last time on the map; a player who "
        "was not there takes the one left over."
    )
    second: str | None = Field(
        default=None,
        description="The next likeliest agent: the one the player has played most on the map, then "
        "anywhere, that is not `agent`; null when the player has played no other.",
    )
    before: Share = Field(
        description="count = the player's earlier maps here on `agent`, for any team; total = the "
        "player's earlier maps here. Every map of the data, whatever the window."
    )


class DetailPlayer(Out):
    """One of the five behind the numbers that need round detail."""

    name: str = Field(description="Player handle.")
    current: bool = Field(description="Whether they are one of `players`.")
    agent: str | None = Field(
        description="The agent they played most in those maps; null when unknown."
    )
    deaths: int = Field(description="Their deaths in those maps.")
    trades: list[Trade] = Field(
        description="Which of these five traded their deaths, most first (ties by name)."
    )
    utility: UtilityUse = Field(description="Their utility in those maps.")


class EarlierPlayer(Out):
    """One of `players` whose only maps with round detail are for another team."""

    name: str = Field(description="Player handle.")
    team: str = Field(description="The slug of the team they played those maps for, the latest.")
    agent: str | None = Field(
        description="The agent they played most in those maps; null when unknown."
    )
    utility: UtilityUse = Field(description="Their utility in those maps.")


class PlayersOut(Windowed):
    """The team's players in the window."""

    players: list[Player] = Field(
        description="The five with the latest maps of the window, most maps first (ties by name)."
    )
    detail_five: list[DetailPlayer] = Field(
        description="At most five with maps with round detail for the team in the slice: those of "
        "`players` first, then former players with the most such maps. GRID gives no round detail "
        "for some maps, so a new player can be missing here."
    )
    earlier: list[EarlierPlayer] = Field(
        description="Those of `players` missing in `detail_five` who have such maps for another "
        "team in the window, on `map` when it is given."
    )
    assists: list[AssistPair] = Field(
        description="Who helps whom to a kill, for every two of `players` with one, over every "
        "map of the slice: a record."
    )
    gun_wins: list[GunWin] = Field(
        description="Full-buy guns, half-buy guns, then pistol-round sidearms, most held first "
        "(ties by name). A record."
    )
    utility: UtilityUse | None = Field(
        description="Of everyone who played for the team in the slice, listed in `players` or "
        "not; null without round detail."
    )
    next_five: list[NextAgent] = Field(
        default=[],
        description="With `map` only: the agents we expect of the five players of the team's "
        "latest map, by player: the five of the team's last time here, whatever the window. "
        "`next_agent` and `next_five` in /accuracy hold its test. Empty without `map` and when "
        "the team has no full line-up here yet.",
    )
    next_last: LastTime | None = Field(
        default=None,
        description="The team's last time on the map, counted to its latest map: `next_five` is "
        "right less often the longer ago it was, and after a loss (`agents_by_last` in /accuracy). "
        "Null when `next_five` is empty.",
    )
