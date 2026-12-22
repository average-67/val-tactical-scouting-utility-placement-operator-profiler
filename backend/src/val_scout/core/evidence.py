# The same text in both apps but the package name: change both together.

from enum import StrEnum

from pydantic import Field

from val_scout.schemas.base import Out

THIN = 8  # fewer chances than this is a thin sample: the client greys it, the API never marks it

# the sentences every answer's descriptions share, so they are never retyped
HISTORY_NOTE = "History, never a forecast."


# what a held-out test found, inside `evaluate` and the export; never on the API
class Evidence(StrEnum):
    repeats = "repeats"
    history = "history"
    estimated = "estimated"
    untested = "untested"


class Share(Out):
    """How often: `count` of `total` (12 of 20 games); the client divides and greys a small one."""

    count: int = Field(description="Events counted: the numerator, 0 <= count <= total.")
    total: int = Field(description="Chances: the denominator and sample size; 0 when none.")
