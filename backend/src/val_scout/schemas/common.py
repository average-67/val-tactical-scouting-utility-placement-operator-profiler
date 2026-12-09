from typing import TYPE_CHECKING, Any

from pydantic import AliasChoices, Field

from val_scout.core.evidence import Rate

if TYPE_CHECKING:
    from val_scout.schemas.enums import Unit

RANGE = "; low/high = 95% Wilson range; thin when n < 8"


# The description of a Rate field: what x and n count, then the shared range and thin note.
def rated(text: str) -> str:
    return text + RANGE


# A Rate as the API sends it, for the schema examples (made-up values).
def example(x: int, n: int, unit: Unit) -> dict:
    return Rate(x=x, n=n, unit=unit).model_dump()


# A public key read from a table column of another name (e.g. `team` from `team_id`, which holds
# the team slug after the store has swapped the GRID IDs).
def key(name: str, column: str, description: str) -> Any:  # noqa: ANN401 (a pydantic Field)
    return Field(validation_alias=AliasChoices(name, column), description=description)
