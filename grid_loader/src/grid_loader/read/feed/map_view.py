from typing import TYPE_CHECKING, NamedTuple, Self

if TYPE_CHECKING:
    from grid_loader.read.models import Json

type Point = tuple[float, float]

FAR_LEFT, FAR_RIGHT = -0.05, 1.05


class MapView(NamedTuple):
    x_mult: float
    y_mult: float
    x_add: float
    y_add: float

    @classmethod
    def of(cls, profile: Json) -> Self:
        return cls(*(profile[name] for name in cls._fields))

    def on_picture(self, at: Point | None) -> tuple[float | None, float | None]:
        if at is None:
            return None, None
        x = at[1] * self.x_mult + self.x_add
        y = at[0] * self.y_mult + self.y_add
        is_near = FAR_LEFT <= x <= FAR_RIGHT and FAR_LEFT <= y <= FAR_RIGHT
        return (x, y) if is_near else (None, None)
