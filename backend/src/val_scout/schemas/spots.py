from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import Frame
from val_scout.schemas.scope import Scoped


class Spot(Claimed):
    """A place where the team casts one ability again and again, set against the league."""

    cell: int = Field(
        description="Cell of the spot's centre (a real cast position): row * grid + col on the "
        "minimap image (`SpotsOut.frame`), row 0 at the top."
    )
    callout: str | None = Field(
        default=None,
        description="Plain place name: nearest named area of the map (a site or spawn) within "
        "3 cells of `cell`, straight-line on the frame; null when none is near.",
    )
    side: Side = Field(description="The side its casts were found on.")
    ability: str = Field(description="Ability name.")
    agent: str = Field(description="The agent who cast it most here; `rounds` counts its rounds.")
    rounds: Rate = Field(
        description="x = rounds with the ability cast within 3.5 m of the spot; n = the team's "
        "rounds on the agent on that side."
    )
    league: Rate = Field(description="The same over every other team in the window, map and side.")
    maps: Rate = Field(
        description="x = maps with a cast here; n = the team's maps on the agent on that side. "
        "Behind `evidence`; always 2+ maps."
    )
    early: Rate = Field(
        description="x = casts here before 20 s of the round (buy phase included); n = casts "
        "here. More than half: a setup, the only kind that can be `repeats`."
    )
    players: list[str] = Field(description="Up to 3 handles who cast it here, most casts first.")
    owner: str | None = Field(
        default=None,
        description="Handle of the one player who cast every cast here, set only for a setup "
        "habit (4+ maps and 80%+ of them, most casts before 10 s): the player tier, tested on "
        "its own (`test`: spots_player, or spots_player_placeable for a placeable on defense); "
        "null otherwise.",
    )
    median_t: float | None = Field(
        description="Median seconds after the buy phase of its live-round casts; null when those "
        "come from under 2 maps."
    )
    timed: Rate = Field(
        description="The sample behind `median_t`: x = casts here after the buy phase; n = casts "
        "here."
    )


class AbilityRow(Out):
    """One ability's use by the team on the map."""

    ability: str = Field(description="Ability name.")
    agent: str = Field(description="Agent who cast it.")
    cls: str = Field(
        description="Utility class: placeable | recon | smoke | stall | flash | ultimate | other."
    )
    uses: Rate = Field(
        description="x = casts of the ability, buy phase included; n = all the team's casts on "
        "the map."
    )
    rounds: Rate = Field(description="x = rounds with a cast; n = the team's rounds on the map.")
    buy_phase: Rate = Field(description="x = casts during the buy phase; n = casts of it.")
    median_t: float | None = Field(
        description="Median seconds after the buy phase of its live-round casts; null when those "
        "come from under 2 maps."
    )
    timed: Rate = Field(
        description="The sample behind `median_t`: x = casts after the buy phase; n = casts of it."
    )
    top_player: str | None = Field(description="Handle who cast it most (ties by handle).")
    drawn: int = Field(
        default=0,
        description="Of the casts of this ability on the map (all its agents), those in the cells "
        "of /maps/utility under the same key: a cell needs 8+ casts to show, so the rest of "
        "`uses.x` are not drawn. Set by the export from that layer.",
    )


class SpotsOut(Scoped):
    """The team's repeated utility spots and its ability table on one map in the window."""

    grid: int = Field(description="Cells per side of the frame `Spot.cell` points into.")
    frame: Frame = Field(description="The minimap image `Spot.cell` is counted on.")
    spots: list[Spot] = Field(
        description="Per side, the 8 most-used spots of each utility class; most rounds first "
        "(ties by cell and ability). Only spots used in 2+ maps."
    )
    abilities: list[AbilityRow] = Field(description="Both sides; by class, then most used.")
