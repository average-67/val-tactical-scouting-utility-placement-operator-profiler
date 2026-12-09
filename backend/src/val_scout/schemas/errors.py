from pydantic import Field

from val_scout.schemas.base import Out
from val_scout.schemas.enums import ErrorCode


class ErrorOut(Out):
    """An error answer: a stable code and the values to put in its message; the client words it."""

    code: ErrorCode = Field(description="What went wrong, as a stable code.")
    params: dict[str, str | int] = Field(
        description="Values for the message: the unknown team, the step, the field. Never the "
        "whole input."
    )
