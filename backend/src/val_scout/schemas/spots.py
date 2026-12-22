from pydantic import Field

from val_scout.core.evidence import Evidence, Share
from val_scout.schemas.base import Out
from val_scout.schemas.common import GameRef
from val_scout.schemas.enums import BuyKind, Side
from val_scout.schemas.maps import Frame
from val_scout.schemas.window import Windowed


class Concentration(Out):
    """How much of a spot's rounds one series carries."""

    top: Share = Field(
        description="count = rounds of the series with the most rounds at the spot; total = all "
        "its "
        "rounds; only spots with 6+ rounds from 3+ series."
    )
    warn: bool = Field(
        description="True when the spot fails the drop-one-series gate: one series over half of "
        "its rounds, or fewer than 4 rounds from 2 series left without the largest."
    )


class Check(Out):
    """Whether the spot still shows in the team's newest event of the window."""

    older: Share = Field(
        description="count = rounds with the ability cast at the spot in the window's earlier "
        "events; total = the team's rounds on the agent there."
    )
    newer: Share = Field(
        description="The same in the window's newest event; only 15+ rounds, and the older side "
        "30+ rounds from 3+ maps."
    )
    holds: bool = Field(
        description="True when the newer rate is at least half of the older rate; false: "
        "invalidated."
    )


class Wall(Out):
    """A straight wall drawn from the spot along the mean aim: an estimate, not where it landed."""

    from_cell: int = Field(description="Cell of the spot, counted like `Spot.cell`.")
    end_cell: int = Field(
        description="Cell `length_m` along the mean aim from the spot, counted the same way."
    )
    length_m: float = Field(
        description="The assumed length of the wall in metres: the 90th percentile of how far "
        "along the aim damaged victims stood."
    )
    evidence: Evidence = Field(
        default=Evidence.estimated,
        description="Always estimated: the data never shows where the wall landed.",
    )


class Aim(Out):
    """Where the team's casts from the spot are aimed, against the casts there in other games."""

    toward: str | None = Field(
        description="Plain place name of the map 15 m along the mean aim, on the same rule as "
        "`Spot.callout`; null when the aim is mostly up or down or the map has no names."
    )
    to_cell: int | None = Field(
        description="Cell of the place 15 m along the mean aim (the one `toward` names), counted "
        "like `Spot.cell`; null when the aim is mostly up or down."
    )
    bearing: int | None = Field(
        default=None,
        description="Direction of the mean aim on the minimap image in degrees, 0 = right, 90 = "
        "down; null when the aim is mostly up or down.",
    )
    pitch: int = Field(
        default=0, description="Degrees of the mean aim above (+) or below (-) the horizon."
    )
    wall: Wall | None = Field(
        default=None,
        description="Set for Phoenix's Blaze only (the one straight wall with a measured length); "
        "null for every other ability.",
    )
    steady: float = Field(
        description="Length of the mean unit aim vector of the casts, 0.9 to 1: 1 is every cast "
        "aimed alike."
    )
    within: Share = Field(
        description="count = casts aimed within 25 degrees of the mean aim; total = casts with "
        "an aim "
        "here, 4+ from 3+ series."
    )
    league: Share | None = Field(
        description="count = casts from the same spot, in the games the team did not play, aimed "
        "within 25 degrees of the same aim; total = those casts with an aim; null under 10 casts "
        "or 3 teams."
    )


class Spot(Out):
    """A place where the team cast one ability in many rounds, set against the league."""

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
    rounds: Share = Field(
        description="count = rounds with the ability cast within 3.5 m of the spot; total = the "
        "team's "
        "rounds on the agent on that side."
    )
    league: Share = Field(
        description="The same over the window's games the team did not play, same map and side."
    )
    maps: Share = Field(
        description="count = maps with a cast here; total = the team's maps on the agent on that "
        "side."
        ""
    )
    by_buy: dict[BuyKind, Share] = Field(
        default_factory=dict,
        description="Per round type: count = the spot's rounds of that type (a record); "
        "total = the team's rounds of that type on this map and side. Empty without round types.",
    )
    early: Share = Field(
        description="count = casts here before 20 s of the round (buy phase included); total = "
        "casts "
        "here. More than half: a setup."
    )
    players: list[str] = Field(description="Up to 3 handles who cast it here, most casts first.")
    owner: str | None = Field(
        default=None,
        description="Handle of the one player who cast every cast here, set only for a setup "
        "habit (4+ maps and 80%+ of them, most casts before 10 s): the player tier, tested on "
        "its own (`/accuracy` spots_player, or spots_player_placeable for a placeable on "
        "defense); null otherwise.",
    )
    median_s: float | None = Field(
        description="Median seconds after the buy phase of its live-round casts; null without one."
    )
    timed: Share = Field(
        description="The sample behind `median_s`: count = casts here after the buy phase; total "
        "= casts "
        "here."
    )
    concentration: Concentration | None = Field(
        default=None, description="Null unless the spot has 6+ rounds from 3+ series."
    )
    check: Check | None = Field(
        default=None,
        description="Null unless the window has an older and a newest event with enough rounds.",
    )
    games: list[GameRef] = Field(
        default_factory=list,
        description="The maps behind `maps`: up to 20, newest first; /history `spot` (this cell, "
        "with `ability`) keeps exactly these.",
    )
    aim: Aim | None = Field(
        default=None,
        description="Null unless 4+ flash, smoke, recon or stall casts from 3+ series here share "
        "one aim (mean aim vector 0.9+); `/accuracy` aim_direction is the next-event test of the "
        "same rule on a thrower's 5 m cells.",
    )


class AbilityRow(Out):
    """One ability's use by the team on the map."""

    ability: str = Field(description="Ability name.")
    agent: str = Field(description="Agent who cast it.")
    cls: str = Field(
        description="Utility class: placeable | recon | smoke | wall | stall | flash | ultimate "
        "| other."
    )
    uses: Share = Field(
        description="count = casts of the ability, buy phase included; total = all the team's "
        "casts on "
        "the map."
    )
    rounds: Share = Field(
        description="count = rounds with a cast; total = the team's rounds on the map."
    )
    buy_phase: Share = Field(description="count = casts during the buy phase; total = casts of it.")
    median_s: float | None = Field(
        description="Median seconds after the buy phase of its live-round casts; null without one."
    )
    timed: Share = Field(
        description="The sample behind `median_s`: count = casts after the buy phase; total = "
        "casts of it."
    )
    top_player: str | None = Field(description="Handle who cast it most (ties by handle).")
    drawn: int = Field(
        default=0,
        description="Of the casts of this ability on the map (all its agents), those in the cells "
        "of /maps/utility under the same key: every cell with a count is listed, so the rest of "
        "`uses.count` are casts off the minimap image, not drawn. Set by the export from that "
        "layer.",
    )
    games: list[GameRef] = Field(
        default_factory=list,
        description="The maps behind `rounds`: up to 20, newest first; /history `ability` keeps "
        "exactly these.",
    )


class SpotsOut(Windowed):
    """The team's most used utility spots and its ability table on one map in the window."""

    grid: int = Field(description="Cells per side of the frame `Spot.cell` points into.")
    frame: Frame = Field(description="The minimap image `Spot.cell` is counted on.")
    metre: float = Field(description="One metre of the map as a share of the minimap's width.")
    spots: list[Spot] = Field(
        description="Per side, the 8 most-used spots of each utility class; most rounds first "
        "(ties by cell and ability)."
    )
    abilities: list[AbilityRow] = Field(description="Both sides; by class, then most used.")
