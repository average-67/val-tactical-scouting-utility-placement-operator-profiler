from fastapi import APIRouter

from val_scout.api.routes import catalog, composed, team


def routers() -> list[APIRouter]:
    return [catalog.router(), catalog.scoped(), team.router(), composed.router()]
