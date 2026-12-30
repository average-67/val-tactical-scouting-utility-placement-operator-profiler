from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import RoundEnd, RoundWinner, Side, VetoAction, VetoWho
from val_scout.schemas.window import Windowed


class HistoryVeto(Out):
    """One recorded veto step of the series."""

    step: int = Field(description="Place in the veto, from 1.")
    who: VetoWho = Field(description="The team that acted; both for the decider.")
    kind: VetoAction = Field(description="ban, pick or the map left as the decider.")
    map: str = Field(description="The map.")


class HistoryRound(Out):
    """One round of a map: who won it and the live chance the league's rounds gave the team."""

    number: int = Field(description="Round number on the map, from 1.")
    side: Side | None = Field(description="The team's side; null when the data has none.")
    winner: RoundWinner = Field(description="The team that won the round.")
    ended: RoundEnd | None = Field(
        description="How it was won: the other team eliminated, the spike exploded (spike) or "
        "defused, or the time ran out; null when the data has none."
    )
    chance_before: float | None = Field(
        description="The team's chance of winning the round in percent, known before it: its "
        "side, both teams' buys and the score, over every team's earlier days, its own too. Null "
        "when they had too few earlier rounds like it or a buy is unknown. A record: "
        "`round_chance` in /accuracy is record_only."
    )
    winner_chance_before: float | None = Field(
        description="On a `turning` round: the chance the round's winner had before it, in "
        "percent, counted like `chance_before`. Each team's chance is counted on its own, so the "
        "two need not add up to 100. Null on every other round."
    )
    turning: bool = Field(
        description="True for the 3 rounds of the map the chance called least likely for the "
        "team that won them (under 50%)."
    )


class MapPlayer(Out):
    """One player of the team on one map: his agent and fights, as a summary row."""

    name: str = Field(description="Player handle.")
    agent: str | None = Field(description="The agent he played most rounds on.")
    rounds: int = Field(description="Rounds he played.")
    kills: int = Field(description="Players of the other team he killed.")
    deaths: int = Field(description="Times he was killed.")
    assists: int = Field(
        description="Players of the other team he hit before a teammate killed them."
    )
    damage: int = Field(description="Damage he dealt to the other team.")


class MapDuel(Out):
    """One player of the team against one of the other team on one map: kills, damage each way."""

    player: str = Field(description="The team's player.")
    against: str = Field(description="The other team's player.")
    kills: int = Field(description="Times he killed him.")
    deaths: int = Field(description="Times he was killed by him.")
    first_kills: int = Field(description="Of `kills`, the round's first kill.")
    first_deaths: int = Field(description="Of `deaths`, the round's first kill.")
    operator_kills: int = Field(description="Of `kills`, made with an Operator.")
    operator_deaths: int = Field(description="Of `deaths`, made with an Operator.")
    trade_kills: int = Field(
        description="Of `kills`, made within 5 s after that player had killed a teammate."
    )
    trade_deaths: int = Field(
        description="Of `deaths`, within 5 s after killing a teammate of that player."
    )
    damage: int = Field(description="Damage dealt to that player.")
    damage_taken: int = Field(description="Damage taken from that player.")


class MapUtility(Out):
    """One ability of the team on one map: how often it was cast."""

    ability: str = Field(description="The ability.")
    agent: str = Field(description="The agent whose ability it is.")
    casts: int = Field(description="Times it was cast, the buy phase included.")
    rounds: Share = Field(
        description="count = rounds with a cast of it; total = rounds played on the map."
    )


class HistoryMap(Out):
    """One map of a series: how it went and who played what."""

    game_number: int = Field(description="Place in the series, 1-5; 0 when the data has none.")
    date: str = Field(description="Date of the map, YYYY-MM-DD; empty when unknown.")
    map: str = Field(description="Map name.")
    won: bool | None = Field(description="True when the team won the map; null when unknown.")
    score: Share = Field(
        description="count = rounds the team won; total = rounds played on the map."
    )
    picked_by: VetoWho | None = Field(
        description="Who picked the map in the veto (both: the decider); null when no veto is "
        "recorded."
    )
    agents: list[str] = Field(description="The team's agents on the map, by name.")
    their_agents: list[str] = Field(description="The opponent's agents on the map, by name.")
    rounds: list[HistoryRound] = Field(
        description="Every round of the map in play order; empty when the data has none."
    )
    players: list[MapPlayer] = Field(
        description="The team's players on the map, most kills first (ties by name); empty "
        "without round detail.",
    )
    duels: list[MapDuel] = Field(
        description="Each pair of the team's and the other team's players with a kill or damage "
        "between them, by player then most kills; empty without round detail.",
    )
    utility: list[MapUtility] = Field(
        description="The team's 5 most cast abilities on the map, without the ones that only "
        "move the caster, Astra's stars, Chamber's pistol and Reyna's Dismiss, most casts first "
        "(ties by rounds, then name); empty without round detail.",
    )


class HistorySeries(Out):
    """One series of the team in the window, its maps in play order."""

    key: str = Field(
        description="The series, `date-team-team`: the date of its first map and both team slugs "
        "in alphabetical order, `-2` and so on when the same pair met again that day. The "
        "`{series}` of /replay and /review."
    )
    date: str = Field(description="Date of the series' first map in the window, YYYY-MM-DD.")
    event: str = Field(description="The event the series belongs to.")
    opponent: str = Field(description="The opponent's team slug.")
    score: Share = Field(
        description="count = maps the team won; total = its maps of this series in the window "
        "with a known winner (whatever `map` or `agent` cut from `games`)."
    )
    won: bool | None = Field(
        description="True when the team won more maps than it lost, false when it lost more; null "
        "when level."
    )
    replay: bool = Field(
        description="True when /replay/{series} has this series: we called its veto, the "
        "team's agents or both."
    )
    review: bool = Field(
        description="True when /review/{series} has this series: the sheet had lines before it."
    )
    veto: list[HistoryVeto] = Field(
        description="The recorded veto steps in order; empty when the series has none (the data "
        "records vetoes for some events only)."
    )
    games: list[HistoryMap] = Field(
        description="The maps in play order; with a cut (`map`, `agent`, `how`) only those that "
        "match."
    )


class HistoryOut(Windowed):
    """A team's series and maps in the window, newest series first."""

    record: Share = Field(
        description="count = listed maps the team won; total = listed maps with a known winner. "
        "After `opponent`, `map`, `agent` and `how` it counts the maps they leave."
    )
    series_record: Share = Field(
        description="count = listed series the team won; total = listed series (those with a map "
        "left) with a winner."
    )
    matches: list[HistorySeries] = Field(
        description="Newest series first (ties by key); empty when the cuts leave none."
    )


class StoredHistory(Out):
    """The all-window history of one team as stored, with the windows of each map. Not served."""

    matches: list[HistorySeries] = Field(description="Newest series first.")
    windows: dict[str, list[str]] = Field(
        description="`<series key>/<index in its games>` -> the window keys the map is in."
    )
    holders: dict[str, list[str]] = Field(
        description="By the same key, `<weapon>:<agent>` of the team's players who held one."
    )
