from pydantic import Field

from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, RoundWinner, Side, SpikeAct, StepWho


class Buy(Out):
    """What one team bought for one round."""

    kind: BuyKind | None = Field(description="pistol, eco, half or full; null when unknown.")
    loadout: int | None = Field(
        description="Value of the five loadouts in credits; null when unknown."
    )
    guns: list[str] = Field(
        description="The different guns the five players held, by name; without sidearms."
    )


class RoundBuys(Out):
    """Both teams' buys of one round."""

    number: int = Field(description="Round number on the map, from 1.")
    team: Buy = Field(description="The team's buy.")
    opponent: Buy = Field(description="The opponent's buy.")


class OneGameOut(Out):
    """One map of a series, round by round: what both teams bought."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    game_number: int = Field(description="Place in the series, 1-5.")
    opponent: str = Field(description="The opponent's team slug.")
    map: str = Field(description="Map name.")
    detail: bool = Field(
        description="Whether the map has round detail; false: `rounds` is empty and no round can "
        "be played back."
    )
    rounds: list[RoundBuys] = Field(description="Every round in play order.")


class Spot(Out):
    """A place on the map image, rounded to a cell of `grid` by `grid`."""

    u: float = Field(description="Cell centre across the image, 0 at the left edge.")
    v: float = Field(description="Cell centre down the image, 0 at the top edge.")


class Step(Spot):
    """Where a player stood."""

    t: int = Field(description="Seconds since the round began.")


class Path(Out):
    """Where one player went until he died or the round ended, a place every 4 s."""

    who: StepWho = Field(description="team or opponent.")
    name: str = Field(description="Player handle.")
    agent: str | None = Field(description="The agent he played; null when unknown.")
    steps: list[Step] = Field(description="The places in time order.")
    gun: str | None = Field(description="The gun of the round; null without one or unknown.")
    sidearm: str | None = Field(description="The sidearm of the round; null when unknown.")
    kills: int = Field(description="Kills on the map in the rounds before this one.")
    deaths: int = Field(description="Deaths on the map in the rounds before this one.")
    assists: int = Field(description="Assists on the map in the rounds before this one.")


class RoundKill(Spot):
    """One kill of the round, at the place the victim stood."""

    t: int = Field(description="Seconds since the round began.")
    who: StepWho = Field(description="Whose kill it is: team or opponent.")
    killer: str = Field(description="Who got it.")
    victim: str = Field(description="Who died.")
    weapon: str | None = Field(description="With which gun; null for an ability or unknown.")
    ability: str | None = Field(description="With which ability; null for a gun or unknown.")
    assists: list[str] = Field(description="Who helped.")
    origin: Origin | None = Field(description="Where the killer stood; null when not known.")


class Origin(Spot):
    """Where a killer stood."""


class CastAim(Out):
    """Where the caster looked."""

    bearing: int = Field(description="Degrees on the minimap image, 0 = right, 90 = down.")
    pitch: int = Field(description="Degrees above (+) or below (-) the horizon.")


class RoundCast(Spot):
    """One ability used in the round, at the place it was cast."""

    t: int = Field(
        description="Seconds since the round began; below 0 when set up in the buy phase."
    )
    who: StepWho = Field(description="team or opponent.")
    name: str = Field(description="Who cast it.")
    ability: str = Field(description="The ability.")
    ultimate: bool = Field(description="Whether it is the agent's ultimate.")
    aim: CastAim | None = Field(description="Where the caster looked; null when not known.")


class SpikeMoment(Spot):
    """The spike planted or defused."""

    t: int = Field(description="Seconds since the round began.")
    who: StepWho = Field(description="team or opponent.")
    name: str | None = Field(description="Who did it; null when unknown.")
    act: SpikeAct = Field(description="planted, defuse_started or defused.")


class OneRoundOut(Out):
    """One round played back: the ten players on the map, the kills, the abilities, the spike."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    game_number: int = Field(description="Place in the series, 1-5.")
    number: int = Field(description="Round number on the map, from 1.")
    opponent: str = Field(description="The opponent's team slug.")
    map: str = Field(description="Map name.")
    side: Side = Field(description="The team's side.")
    winner: RoundWinner = Field(description="The team that won the round.")
    length_s: int = Field(description="Seconds until the last thing in the lists below.")
    paths: list[Path] = Field(description="Where the ten players went.")
    kills: list[RoundKill] = Field(description="The kills in time order.")
    casts: list[RoundCast] = Field(description="The abilities in time order.")
    spike: list[SpikeMoment] = Field(description="The plant and the defuse, when they happened.")
    grid: int = Field(description="Cells per side of the map image the places are rounded to.")
    metre: float = Field(description="One metre as a part of the minimap width.")
