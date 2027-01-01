from abc import ABC, abstractmethod
from typing import TYPE_CHECKING, ClassVar

if TYPE_CHECKING:
    from val_scout.dao.store import Store


class Study[Result](ABC):
    name: ClassVar[str]
    hackathon_only: ClassVar[bool] = False

    @abstractmethod
    def run(self, store: Store) -> Result: ...


class MapStudy[Result](ABC):
    name: ClassVar[str]

    @abstractmethod
    def run(self, store: Store, map_name: str) -> Result: ...
