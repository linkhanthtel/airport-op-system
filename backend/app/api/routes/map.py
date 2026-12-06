from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.services import network

router = APIRouter(prefix="/map", tags=["map"])


@router.get("/network")
def route_network(db: DbSession, _: CurrentUser, days: Annotated[int, Query(ge=1, le=90)] = 14) -> dict:
    """Airports, routes and airlines flown from the home airport over the last N days."""
    return network.network(db, days)


@router.get("/flights")
def flight_paths(db: DbSession, _: CurrentUser) -> dict:
    """Today's flight paths with take-off and landing times, for live and replay views."""
    return network.flight_paths(db)
