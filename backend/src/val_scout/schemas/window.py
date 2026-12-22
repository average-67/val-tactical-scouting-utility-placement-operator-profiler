from typing import Any

from pydantic import ConfigDict, Field

from val_scout.schemas.base import Out
from val_scout.schemas.enums import WindowKind


class Window(Out):
    """The window an answer counted, by name; no game ids, no dates."""

    key: str = Field(description="What `window` takes to ask for this window again.")
    kind: WindowKind = Field(description="What the window is; `meta` is the default patch range.")
    season: str | None = Field(
        default=None, description='The season (year) it is cut to, e.g. "2026"; null when none.'
    )
    event: str | None = Field(
        default=None, description="The event name it is cut to; null when none."
    )
    patches: list[str] = Field(
        default=[], description="The first and last patch of a patch range; empty otherwise."
    )


# the stored answer has no window or games; every 200 adds them, so the contract marks them required
def _required(schema: dict[str, Any]) -> None:
    for name in ("window", "games"):
        schema["properties"][name].pop("default", None)
    schema["required"] = [*schema.get("required", []), "window", "games"]


class Windowed(Out):
    """A team answer that says which window it counted."""

    model_config = ConfigDict(json_schema_extra=_required)

    window: Window = Field(
        default=Window(key="", kind=WindowKind.all),
        description="The window the answer counts: the one asked, else the default (the team's "
        "meta window, else its latest season). `key` is what `window` takes. In a patch range a "
        "`league` figure counts only the teams that played on both its end patches.",
    )
    games: int = Field(
        default=0,
        description="The team's maps in the window (on `map` when set): the cuts `side`, `agent`, "
        "`player` and `ability` do not change it. Print it as the header count.",
    )
