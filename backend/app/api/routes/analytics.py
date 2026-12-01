from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.services import analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/summary")
def summary(db: DbSession, _: CurrentUser, days: Annotated[int, Query(ge=7, le=90)] = 14) -> dict:
    """KPIs for the last `days` days (including today) compared with the period before."""
    return analytics.period_summary(db, days)


@router.get("/today")
def today(db: DbSession, _: CurrentUser) -> dict:
    """Hourly movements, gate utilisation and staff coverage for today."""
    return analytics.today_summary(db)
