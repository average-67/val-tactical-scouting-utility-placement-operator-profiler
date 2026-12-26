from dataclasses import dataclass, field

from val_scout.core.game import COUNT_NOTE

type Prop = dict[str, object]


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    path: str
    properties: dict[str, Prop] = field(default_factory=dict)
    required: tuple[str, ...] = ()
    count_note: str | None = COUNT_NOTE

    def schema(self) -> dict[str, object]:
        return {
            "name": self.name,
            "description": f"{self.description} {self.count_note}"
            if self.count_note
            else self.description,
            "inputSchema": {
                "type": "object",
                "properties": self.properties,
                "required": list(self.required),
                "additionalProperties": False,
            },
            "annotations": {"readOnlyHint": True},
        }
