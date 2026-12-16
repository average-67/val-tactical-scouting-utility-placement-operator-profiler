from fastapi import APIRouter

from val_scout.api.routes import catalog, composed, signals, team


def routers() -> list[APIRouter]:
    return [catalog.router(), catalog.scoped(), team.router(), signals.router(), composed.router()]
