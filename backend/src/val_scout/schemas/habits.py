from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import BuyKind, HabitKey, Side
from val_scout.schemas.money import Money
from val_scout.schemas.window import Windowed


class Habit(Out):
    """One habit of the team with the league figure beside it."""

    key: HabitKey = Field(
        description="The habit; pace and trade come once per side. What each counts: "
        "/api/accuracy `habits` says whether it came back in later games. The Operator "
        "rounds are on /operator."
    )
    side: Side | None = Field(description="The side it is counted on; null for both.")
    rate: Share = Field(description="The team's count: rounds, or maps for comp.")
    league: Share | None = Field(
        description="The same count over the window's games on the map the team did not play; "
        "null for "
        "light_buy, a record with no league figure."
    )
    comp: list[str] | None = Field(
        description="comp only: the five agents of the team's top comp; null otherwise or with "
        "no comp."
    )


class Bonus(Out):
    """The round after a won pistol: what the team bought and whether it won, with the league."""

    buys: dict[BuyKind, Share] = Field(
        description="Per buy (eco, half, full): count = the team's round-2 (and round-14) rounds "
        "after a won pistol with that buy; total = the team's rounds after a won pistol. A record "
        "of what they did;"
    )
    won: Share = Field(
        description="count = those rounds won; total = rounds after a won pistol. A record."
    )
    league_buys: dict[BuyKind, Share] = Field(
        description="`buys` over the window's games on the map the team did not play."
    )
    league_won: Share = Field(description="`won` over the games the team did not play.")


class Macro(Out):
    """How fast the team's attack rounds go."""

    first_kill_before_20: Share = Field(
        description="count = attack rounds with the round's first kill before 20 s after the buy "
        "phase; total = attack rounds with a kill. A record."
    )
    plant_before_40: Share = Field(
        description="count = attack rounds with a plant before 40 s; total = the team's attack "
        "rounds. A record."
    )


class SeenMost(Out):
    """One thing the team did in a share of its rounds or maps, from another answer."""

    label: str = Field(description="What it is, for example `Operator held on defense`.")
    rate: Share = Field(
        description="count = rounds or maps with it; total = rounds or maps it is counted over."
    )


class HabitsOut(Windowed):
    """The team's habits on one map, or on all maps, in the window."""

    habits: list[Habit] = Field(
        description="Furthest from the league first (the gap between `rate` and `league` as "
        "shares); ties in the order pace, trade, post_plant, spacing, pistol, light_buy, comp; "
        "comp only with a map.",
    )
    bonus: Bonus | None = Field(
        default=None, description="Null with `side` or `comp`: it counts both sides."
    )
    macro: Macro | None = Field(
        default=None, description="Attack rounds only: null with `side` defender or `comp`."
    )
    money: list[Money] = Field(
        default_factory=list,
        description="The team's gear and credits left after the buy by round of a half: both "
        "sides, attack, defence, in that order; a side without a recorded round is left out. "
        "A record. `side` keeps that side alone.",
    )
    seen_most: list[SeenMost] = Field(
        default_factory=list,
        description="Up to 6 things the team did in the largest share of their rounds or maps, "
        "composed from the stored spots, Operator and habits answers of the same window and map "
        "(spots need a map): rows under 8 rounds or maps left out; biggest share first, ties by "
        "the larger total then label. A record "
        "of what they did; each row's `rate` carries its sample.",
    )
