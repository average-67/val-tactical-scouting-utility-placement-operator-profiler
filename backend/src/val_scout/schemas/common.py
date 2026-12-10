from typing import TYPE_CHECKING, Any

from pydantic import AliasChoices, Field

from val_scout.core.evidence import Rate

if TYPE_CHECKING:
    from val_scout.schemas.enums import Unit

RANGE = "; low/high = 95% Wilson range; thin when n < 8"


def rated(text: str) -> str:
    return text + RANGE


def example(x: int, n: int, unit: Unit) -> dict:
    return Rate(x=x, n=n, unit=unit).model_dump()


def key(name: str, column: str, description: str) -> Any:  # noqa: ANN401 (a pydantic Field)
    return Field(validation_alias=AliasChoices(name, column), description=description)
