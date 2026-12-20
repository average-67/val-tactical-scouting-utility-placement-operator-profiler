from typing import Any

from pydantic import ConfigDict, Field

from val_scout.schemas.base import Out


# the stored answer has no window or games; every 200 adds them, so the contract marks them required
def _required(schema: dict[str, Any]) -> None:
    for name in ("window", "games"):
        schema["properties"][name].pop("default", None)
    schema["required"] = [*schema.get("required", []), "window", "games"]


class Windowed(Out):
    """A team answer that says which window it counted."""

    model_config = ConfigDict(json_schema_extra=_required)

    window: str = Field(
        default="",
        description="The window the answer counts, as `window` takes it: the one asked, else the "
        "default (the team's meta window, else its latest season).",
    )
    games: int = Field(
        default=0,
        description="The team's maps in the window (on `map` when set): the cuts `side`, `agent`, "
        "`player` and `ability` do not change it. Print it as the header count.",
    )
