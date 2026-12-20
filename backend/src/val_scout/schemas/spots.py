from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import Frame
from val_scout.schemas.scope import Scoped


class Concentration(Claimed):
    """How much of a spot's rounds one series carries."""

    top: Rate = Field(
        description="x = rounds of the series with the most rounds at the spot; n = all its "
        "rounds; only spots with 6+ rounds from 3+ series."
    )
    warn: bool = Field(
        description="True when the spot fails the drop-one-series gate: one series over half of "
        "its rounds, or fewer than 4 rounds from 2 series left without the largest. Such spots "
        "come back less often in the next event."
    )


class Check(Claimed):
    """Whether the spot still shows in the team's newest event of the window."""

    older: Rate = Field(
        description="x = rounds with the ability cast at the spot in the window's earlier "
        "events; n = the team's rounds on the agent there."
    )
    newer: Rate = Field(
        description="The same in the window's newest event; only 15+ rounds, and the older side "
        "30+ rounds from 3+ maps."
    )
    holds: bool = Field(
        description="True when the newer rate is at least half of the older rate; false: "
        "invalidated. A card that still holds shows again in the next event more often."
    )


class Aim(Claimed):
    """Where the team's casts from the spot are aimed, set against other teams' casts there."""

    toward: str | None = Field(
        description="Plain place name of the map 15 m along the mean aim, on the same rule as "
        "`Spot.callout`; null when the aim is mostly up or down or the map has no names."
    )
    steady: float = Field(
        description="Length of the mean unit aim vector of the casts, 0.9 to 1: 1 is every cast "
        "aimed alike."
    )
    within: Rate = Field(
        description="x = casts aimed within 25 degrees of the mean aim; n = casts with an aim "
        "here, 4+ from 3+ series."
    )
    league: Rate | None = Field(
        description="x = other teams' casts from the same spot aimed within 25 degrees of the "
        "same aim; n = their casts with an aim there; null under 10 casts or 3 teams."
    )


class Spot(Claimed):
    """A place where the team casts one ability again and again, set against the league."""

    cell: int = Field(
        description="Cell of the spot's centre (a real cast position): row * grid + col on the "
        "minimap image (`SpotsOut.frame`), row 0 at the top."
    )
    callout: str | None = Field(
        default=None,
        description="Plain place name: nearest named place of the map within "
        '4 cells of `cell`, straight-line on the frame, else the area name (for example "A area"); '
        "null only on a map without names.",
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
        "Behind `evidence`."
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
        description="Median seconds after the buy phase of its live-round casts; null without one."
    )
    timed: Rate = Field(
        description="The sample behind `median_t`: x = casts here after the buy phase; n = casts "
        "here."
    )
    concentration: Concentration | None = Field(
        default=None, description="Null unless the spot has 6+ rounds from 3+ series."
    )
    check: Check | None = Field(
        default=None,
        description="Null unless the window has an older and a newest event with enough rounds.",
    )
    aim: Aim | None = Field(
        default=None,
        description="Null unless 4+ flash, smoke, recon or stall casts from 3+ series here share "
        "one aim (mean aim vector 0.9+). Its `evidence` is the next-event test of the same rule "
        "on a thrower's 5 m cells.",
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
        description="Median seconds after the buy phase of its live-round casts; null without one."
    )
    timed: Rate = Field(
        description="The sample behind `median_t`: x = casts after the buy phase; n = casts of it."
    )
    top_player: str | None = Field(description="Handle who cast it most (ties by handle).")
    drawn: int = Field(
        default=0,
        description="Of the casts of this ability on the map (all its agents), those in the cells "
        "of /maps/utility under the same key: every cell with a count is listed, so the rest of "
        "`uses.x` are casts off the minimap image, not drawn. Set by the export from that layer.",
    )


class SpotsOut(Scoped):
    """The team's repeated utility spots and its ability table on one map in the window."""

    grid: int = Field(description="Cells per side of the frame `Spot.cell` points into.")
    frame: Frame = Field(description="The minimap image `Spot.cell` is counted on.")
    spots: list[Spot] = Field(
        description="Per side, the 8 most-used spots of each utility class; most rounds first "
        "(ties by cell and ability)."
    )
    abilities: list[AbilityRow] = Field(description="Both sides; by class, then most used.")
