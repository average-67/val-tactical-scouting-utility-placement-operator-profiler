from typing import Any

from pydantic import ConfigDict, Field

from val_scout.schemas.base import Out
from val_scout.schemas.enums import Side


class ScopeOut(Out):
    """What a team answer counted: its window, the team's maps in it and the cut itself."""

    window: str = Field(
        description="The window the answer counts, as `window` takes it: the one asked, else the "
        "default (the team's meta window, else its latest season)."
    )
    played: int = Field(
        description="The team's maps behind the answer: in the window, on `map` when set; with "
        "`agent` or `player` on /operator, the maps that holder held the weapon on. Print it as "
        "the header count; 0 when the cut stores no count."
    )
    map: str | None = Field(default=None, description="The map the answer is cut to; null: all.")
    opponent: str | None = Field(
        default=None,
        description="The opponent the answer is for (matchup, sheet) or cut to; null: no opponent.",
    )
    side: Side | None = Field(
        default=None,
        description="The side the rows are cut to (habits, layers, spots); null: both.",
    )
    agent: str | None = Field(
        default=None,
        description="The agent the rows are cut to (operator, spots, utility); null: all.",
    )
    ability: str | None = Field(
        default=None, description="The ability the rows are cut to (spots, utility); null: all."
    )
    player: str | None = Field(
        default=None, description="The player the rows are cut to (operator, spots); null: all."
    )


# the stored answer has no scope; every 200 adds it, so the contract marks it required
def _scope_required(schema: dict[str, Any]) -> None:
    schema["properties"]["scope"].pop("default", None)
    schema["required"] = [*schema.get("required", []), "scope"]


class Scoped(Out):
    """A team answer that says what it counted."""

    model_config = ConfigDict(json_schema_extra=_scope_required)

    scope: ScopeOut = Field(
        default=ScopeOut(window="", played=0),
        description="What this answer counted; the header and summary print it.",
    )
