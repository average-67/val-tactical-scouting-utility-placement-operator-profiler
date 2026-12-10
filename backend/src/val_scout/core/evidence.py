# Change this alongside the League of Legends app's evidence rules.

import math
from typing import Self

from pydantic import ConfigDict, Field, PrivateAttr, computed_field

from val_scout.schemas.base import Out
from val_scout.schemas.enums import Unit

Z95 = 1.959964
THIN = 8  # fewer chances than this is a thin sample: a lead, not a pattern


class Rate(Out):
    """x of n <unit>; low/high = 95% Wilson range of x/n; thin when n < 8."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "x": 12,
                    "n": 20,
                    "unit": next(iter(Unit)).value,
                    "low": 0.387,
                    "high": 0.781,
                    "thin": False,
                }
            ]
        }
    )

    x: int = Field(description="Events counted: the numerator, 0 <= x <= n.")
    n: int = Field(description="Chances: the denominator and sample size; 0 when there was none.")
    unit: Unit = Field(description="What x and n count, plural, e.g. rounds or maps.")
    _game_samples: int | None = PrivateAttr(default=None)
    hidden: bool = Field(
        default=False,
        description="True when the privacy floor removed this count: there was data, too little "
        "to publish. x and n are then 0.",
    )

    def with_game_samples(self, games: int) -> Self:
        self._game_samples = games
        return self

    @property
    def game_samples(self) -> int | None:
        return self._game_samples

    @computed_field(
        description="Low end of the 95% Wilson range of x/n, 0..1, 3 decimals; null when n is 0."
    )
    @property
    def low(self) -> float | None:
        low = wilson(self.x, self.n)[0]
        return None if low is None else round(low, 3)

    @computed_field(
        description="High end of the 95% Wilson range of x/n, 0..1, 3 decimals; null when n is 0."
    )
    @property
    def high(self) -> float | None:
        high = wilson(self.x, self.n)[1]
        return None if high is None else round(high, 3)

    @computed_field(description="True when n < 8: too few chances; show the count, no verdict.")
    @property
    def thin(self) -> bool:
        return self.n < THIN


def wilson(x: int, n: int, z: float = Z95) -> tuple[float | None, float | None]:
    if n <= 0:
        return None, None
    p = x / n
    z2 = z * z
    centre = (p + z2 / (2 * n)) / (1 + z2 / n)
    half = z * math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / (1 + z2 / n)
    return max(0.0, centre - half), min(1.0, centre + half)
