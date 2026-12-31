import logging
from dataclasses import dataclass
from typing import TYPE_CHECKING, Self

from grid_loader.grid.client import GridError

if TYPE_CHECKING:
    from collections.abc import Callable

    from grid_loader.grid.client import Client
    from grid_loader.read.models import Json

type Wrap = Callable[[str], str]

log = logging.getLogger("grid_loader")

DEPTH = 8
OUR_GAME = "Valorant"
QUESTION = """
query {
  __schema {
    queryType { name }
    types {
      name kind
      fields { name args { type { kind } } type { ...T } }
      possibleTypes { name }
    }
  }
}
fragment T on __Type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }
"""


@dataclass(frozen=True, slots=True)
class Part:
    head: str
    inner: str | None
    depth: int

    def render(self, fields: str) -> str:
        return self.head if self.inner is None else f"{self.head} {{ {fields} }}"


@dataclass(frozen=True, slots=True)
class Schema:
    types: dict[str, Json]
    root: str

    @classmethod
    def of(cls, answer: Json) -> Self:
        schema = answer["__schema"]
        return cls({t["name"]: t for t in schema["types"]}, schema["queryType"]["name"])

    def type_of(self, field_name: str) -> str:
        for f in self.types[self.root]["fields"] or []:
            if f["name"] == field_name:
                return _named(f["type"])[0]
        msg = f"GRID has no field {field_name}"
        raise GridError(msg)

    def parts(self, name: str, depth: int = DEPTH) -> list[Part]:
        found = self.types[name]
        kinds = found.get("possibleTypes") or []
        out = [Part("__typename", None, 0)] if kinds else []
        for f in found.get("fields") or []:
            if any(argument["type"]["kind"] == "NON_NULL" for argument in f["args"]):
                continue
            inner, kind = _named(f["type"])
            if kind in {"SCALAR", "ENUM"}:
                out.append(Part(f["name"], None, 0))
            elif depth > 1:
                out.append(Part(f["name"], inner, depth - 1))
        out += [
            Part(f"... on {k['name']}", k["name"], depth)
            for k in kinds
            if k["name"].endswith(OUR_GAME) or "Default" in k["name"]
        ]
        return out

    def selection(self, name: str, depth: int = DEPTH) -> str:
        texts = []
        for part in self.parts(name, depth):
            if part.inner is None:
                texts.append(part.head)
            elif fields := self.selection(part.inner, part.depth):
                texts.append(part.render(fields))
        return " ".join(texts)


def allowed(client: Client, url: str, wrap: Wrap, schema: Schema, name: str, depth: int) -> str:
    everything = schema.selection(name, depth)
    if not everything or client.allows(url, wrap(everything)):
        return everything
    kept = []
    for part in schema.parts(name, depth):
        fields = "" if part.inner is None else schema.selection(part.inner, part.depth)
        if part.inner is not None and not fields:
            continue
        if client.allows(url, wrap(part.render(fields))):
            kept.append(part.render(fields))
            continue
        if part.inner is not None and client.allows(url, wrap(part.render("__typename"))):
            inside = _inside(wrap, part)
            if fields := allowed(client, url, inside, schema, part.inner, part.depth):
                kept.append(part.render(fields))
                continue
        log.info("left out, closed to this key or not in this version: %s.%s", name, part.head)
    return " ".join(kept)


def _inside(wrap: Wrap, part: Part) -> Wrap:
    return lambda fields: wrap(part.render(fields))


def _named(kind: Json) -> tuple[str, str]:
    while kind.get("ofType"):
        kind = kind["ofType"]
    return kind["name"], kind["kind"]
