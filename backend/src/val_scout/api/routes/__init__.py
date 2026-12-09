# one module per area, as in the League of Legends app
from fastapi import APIRouter

from val_scout.api.routes import catalog, team


def routers() -> list[APIRouter]:
    return [catalog.router(), catalog.scoped(), team.router()]
