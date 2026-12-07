from typing import Annotated, Literal

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.services import insights

router = APIRouter(prefix="/insights", tags=["insights"])

SECTIONS = {
    "flights": insights.flights_section,
    "passengers": insights.passengers_section,
    "airside": insights.airside_section,
    "terminal": insights.terminal_section,
}


@router.get("/now")
def now(db: DbSession, _: CurrentUser) -> dict:
    """Latest weather, runway in use and checkpoint waits."""
    return insights.conditions_now(db)


@router.get("/{section}")
def section(
    section: Literal["flights", "passengers", "airside", "terminal"],
    db: DbSession,
    _: CurrentUser,
    days: Annotated[int, Query(ge=1, le=90)] = 14,
) -> dict:
    """Chart data for one analytics tab over the last N days."""
    return SECTIONS[section](db, days)
