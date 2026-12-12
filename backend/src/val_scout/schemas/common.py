from typing import TYPE_CHECKING, Any

from pydantic import AliasChoices, ConfigDict, Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out

if TYPE_CHECKING:
    from val_scout.schemas.enums import Unit

RANGE = "; low/high = 95% Wilson range; thin when n < 8"


def rated(text: str) -> str:
    return text + RANGE


def example(x: int, n: int, unit: Unit) -> dict:
    return Rate(x=x, n=n, unit=unit).model_dump()


def key(name: str, column: str, description: str) -> Any:  # noqa: ANN401 (a pydantic Field)
    return Field(validation_alias=AliasChoices(name, column), description=description)


class ScopeOut(Out):
    """What a team answer counted: its window, the team's maps in the cut and the cut itself."""

    window: str = Field(
        description="The window the answer counts, as `window` takes it: the one asked, else the "
        "default (the team's meta window, else its latest season)."
    )
    maps: int = Field(
        description="The team's maps behind the answer: in the window, on `map` and against "
        "`opponent` when set. Print it as the header count; 0 when the cut stores no count."
    )
    map: str | None = Field(default=None, description="The map the answer is cut to; null: all.")
    opponent: str | None = Field(
        default=None, description="The opponent the answer is cut to; null: every opponent."
    )


# the stored answer has no scope; every 200 adds it, so the contract marks it required
def _scope_required(schema: dict[str, Any]) -> None:
    schema["properties"]["scope"].pop("default", None)
    schema["required"] = [*schema.get("required", []), "scope"]


class Scoped(Out):
    """A team answer that says what it counted."""

    model_config = ConfigDict(json_schema_extra=_scope_required)

    scope: ScopeOut = Field(
        default=ScopeOut(window="", maps=0),
        description="What this answer counted; the header and summary print it.",
    )
