from pydantic import Field

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side
from val_scout.schemas.map.maps import FightBy
from val_scout.schemas.window import Windowed


class SpikeTime(Out):
    """The spikes planted in one part of the round."""

    from_s: int = Field(description="First second of the part, after the buy phase.")
    to_s: int | None = Field(description="Its end; null for the last part, until time runs out.")
    planted: Share = Field(description="count = spikes planted in it; total = spikes planted.")


class SpikeSpot(Out):
    """A cell the spike was planted in."""

    cell: int = Field(description="Cell of the 20 by 20 frame, row * 20 + col, row 0 at the top.")
    u: float = Field(description="Middle of the cell on the minimap image, 0 left to 1 right.")
    v: float = Field(description="The same, 0 top to 1 bottom.")
    planted: Share = Field(description="count = spikes planted there; total = on the site.")


class SpikeSite(Out):
    """One bomb site: how often the spike went down there and how the round ended."""

    site: str = Field(description="Place name of the site, for example `A Site`.")
    planted: Share = Field(description="count = spikes planted on it; total = on every site.")
    league: Share = Field(
        description="`planted` over the games the team did not play, same map and window."
    )
    won: Share = Field(
        description="count = rounds this team won after a plant here; total = plants here."
    )
    spots: list[SpikeSpot] = Field(description="Every cell with a plant, most used first.")


class OrbSpot(Out):
    """One place of an ultimate orb, and who takes it."""

    u: float = Field(description="The place on the minimap image, 0 left to 1 right.")
    v: float = Field(description="The same, 0 top to 1 bottom.")
    callout: str | None = Field(description="Game place name nearest to it.")
    taken: Share = Field(
        description="count = orbs this team took there; total = orbs either team took there, "
        "in its rounds on the side."
    )


class SpikeSide(Out):
    """The spike in the team's rounds on one side of one map."""

    side: Side = Field(
        description="attacker: the team's own plants; defender: the plants against it."
    )
    planted: Share = Field(description="count = rounds with a plant; total = rounds on the side.")
    league: Share = Field(
        description="`planted` over the games the team did not play, same map and window."
    )
    won: Share = Field(
        description="count = rounds this team won after the plant (on defence: retakes); total = "
        "rounds with a plant."
    )
    league_won: Share = Field(description="`won` over the games the team did not play.")
    tapped: Share = Field(
        description="count = rounds in which the defenders began to defuse, let go and began "
        "again; total = rounds with a defuse begun. On defence the team's own, on attack those "
        "against it."
    )
    league_tapped: Share = Field(description="`tapped` over the games the team did not play.")
    orbs: list[OrbSpot] = Field(description="The places of the ultimate orbs, most taken first.")
    times: list[SpikeTime] = Field(description="Before 30 s, 30 to 60 s, 60 s and later.")
    sites: list[SpikeSite] = Field(description="Every site of the map, most plants first.")
    planters: list[FightBy] = Field(
        description="Attack only: up to 5 of the team's players by spikes planted, with the agent "
        "they planted most on."
    )


class SpikeMap(Out):
    """One map of the window."""

    map: str = Field(description="Map name.")
    sides: list[SpikeSide] = Field(description="Attack, then defence; a side needs a round.")


class SpikeOut(Windowed):
    """Where, when and how often the spike goes down in a team's rounds, per map: a record."""

    maps: list[SpikeMap] = Field(description="Maps with round detail, by name.")
