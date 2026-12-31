import math
from bisect import bisect_right
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from grid_loader.read.feed.map_view import Point

STEP = 2
LONGEST_GAP = 10
FASTEST = 1200


class Track:
    def __init__(self) -> None:
        self.times: list[float] = []
        self.places: list[Point] = []
        self.lives: list[tuple[float, bool]] = [(-math.inf, True)]

    def place(self, t: float, at: Point) -> None:
        if not self.times or t > self.times[-1]:
            self.times.append(t)
            self.places.append(at)
        elif t == self.times[-1]:
            self.places[-1] = at

    def alive(self, t: float, *, is_alive: bool) -> None:
        if self.lives[-1][1] != is_alive:
            self.lives.append((t, is_alive))

    def walk(self, start: float, end: float) -> list[Point | None]:
        steps = range(int(max(end - start, 0) // STEP) + 1)
        places = [self.at(start + step * STEP) for step in steps]
        while places and places[-1] is None:
            places.pop()
        return places

    def at(self, t: float) -> Point | None:
        if not self.lives[bisect_right(self.lives, (t, True)) - 1][1]:
            return None
        after = bisect_right(self.times, t)
        before = after - 1
        has_before, has_after = before >= 0, after < len(self.times)
        if has_before and has_after and self.times[after] - self.times[before] <= LONGEST_GAP:
            return self._between(before, after, t)
        if has_before and t - self.times[before] <= LONGEST_GAP / 2:
            return self.places[before]
        if has_after and self.times[after] - t <= LONGEST_GAP / 2:
            return self.places[after]
        return None

    def _between(self, before: int, after: int, t: float) -> Point:
        start, stop = self.times[before], self.times[after]
        (x0, y0), (x1, y1) = self.places[before], self.places[after]
        if math.hypot(x1 - x0, y1 - y0) > FASTEST * (stop - start) + FASTEST / 2:
            return (x0, y0) if t - start <= stop - t else (x1, y1)
        share = (t - start) / (stop - start)
        return x0 + (x1 - x0) * share, y0 + (y1 - y0) * share
