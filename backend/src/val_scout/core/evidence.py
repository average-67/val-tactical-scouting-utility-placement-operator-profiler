# The same text in both apps but the package name: change both together.

import math
from enum import StrEnum
from functools import lru_cache
from typing import ClassVar, Self

from pydantic import (
    ConfigDict,
    Field,
    ValidatorFunctionWrapHandler,
    computed_field,
    model_serializer,
    model_validator,
)

from val_scout.schemas.base import Out
from val_scout.schemas.enums import Unit

Z95 = 1.959964
THIN = 8  # fewer chances than this is a thin sample: a lead, not a pattern

# the sentences every answer's descriptions share, so they are never retyped
HISTORY_NOTE = "History, never a forecast."


class Evidence(StrEnum):
    repeats = "repeats"
    history = "history"
    estimated = "estimated"
    untested = "untested"


class Claimed(Out):
    """A block that says what kind of statement it makes and the test behind it."""

    evidence: Evidence = Field(
        description="repeats: a held-out test passed, a tendency; history: counted from the "
        f"record, no test passed. {HISTORY_NOTE} estimated: inferred or shrunk, not read; "
        "untested: a test exists but could not run."
    )
    test: str | None = Field(
        default=None,
        description="Key of the test behind `evidence` in /api/reference `tests[].key`; null "
        "when none was run.",
    )


class Rate(Out):
    """x of n <unit>; low/high = 95% Wilson range of x/n; thin when n < 8."""

    # not a PrivateAttr: pydantic reads one through a Python __getattr__ and sets it up on every
    # construction, and the export builds millions of rates; this is a class default that an
    # instance overrides in its __dict__
    _game_samples: ClassVar[int | None] = None

    @model_validator(mode="wrap")
    @classmethod
    def _restore_game_samples(cls, value: object, handler: ValidatorFunctionWrapHandler) -> Self:
        if not isinstance(value, dict) or "_game_samples" not in value:
            return handler(value)
        samples = value["_game_samples"]
        out = handler({k: v for k, v in value.items() if k != "_game_samples"})
        out.__dict__["_game_samples"] = samples
        return out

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
    hidden: bool = Field(
        default=False,
        description="True when the privacy floor removed this count: there was data, too little "
        "to publish. x and n are then 0.",
    )

    def with_game_samples(self, games: int) -> Self:
        self.__dict__["_game_samples"] = games
        return self

    @property
    def game_samples(self) -> int | None:
        return self._game_samples

    # The export dumps with context {"samples": True}, so the privacy floor reads each rate's game
    # samples in the same pass; it drops them before anything is stored.
    @model_serializer(mode="wrap")
    def _with_samples(self, handler, info):  # noqa: ANN001, ANN202 (no annotation: the schema stays the model's)
        out = handler(self)
        if self._game_samples is not None and info.context and info.context.get("samples"):
            out["_game_samples"] = self._game_samples
        return out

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


# `low` and `high` both ask, and the same (x, n) pairs repeat across the export's millions of rates
@lru_cache(maxsize=1 << 16)
def wilson(x: int, n: int, z: float = Z95) -> tuple[float | None, float | None]:
    if n <= 0:
        return None, None
    p = x / n
    z2 = z * z
    centre = (p + z2 / (2 * n)) / (1 + z2 / n)
    half = z * math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / (1 + z2 / n)
    return max(0.0, centre - half), min(1.0, centre + half)
