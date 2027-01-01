from typing import Any

from pydantic import ConfigDict, Field

from val_scout.schemas.base import Out


class Window(Out):
    """The window an answer counted, by name; no game ids, no dates."""

    key: str = Field(description="What `window` takes to ask for this window again.")
    seasons: list[str] = Field(
        default=[], description='The seasons (years) it is cut to, e.g. "2026", newest first.'
    )
    events: list[str] = Field(
        default=[], description="The names of the events it is cut to, newest first."
    )
    patches: list[str] = Field(
        default=[], description="The first and last patch of a patch range; empty otherwise."
    )


def _required(schema: dict[str, Any]) -> None:
    for name in ("window", "games"):
        schema["properties"][name].pop("default", None)
    schema["required"] = [*schema.get("required", []), "window", "games"]


class Windowed(Out):
    """A team answer that says which window it counted."""

    model_config = ConfigDict(json_schema_extra=_required)

    window: Window = Field(
        default=Window(key=""),
        description="The window the answer counts: the one asked, else `all`. `key` is what "
        "`window` takes. A `league` figure counts the other teams in the same window.",
    )
    games: int = Field(
        default=0,
        description="The team's maps in the window (on `map` when set): the cuts `side`, `agent`, "
        "`player` and `ability` do not change it. Print it as the header count.",
    )
