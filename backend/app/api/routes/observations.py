"""Recorded observations: hourly weather and checkpoint queue samples.

Operators (or an integration such as a METAR feed or queue sensors) post
readings here; the insights endpoints chart them.
"""

from datetime import datetime, timedelta

from fastapi import APIRouter, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession, commit
from app.models import QueueSample, WeatherObservation
from app.models.enums import Checkpoint
from app.schemas.ops import QueueCreate, QueueRead, WeatherCreate, WeatherRead

router = APIRouter(tags=["observations"])


def _range(start: datetime | None, end: datetime | None):
    end = end or datetime.now() + timedelta(minutes=1)
    return start or end - timedelta(hours=24), end


@router.get("/weather", response_model=list[WeatherRead])
def list_weather(db: DbSession, _: CurrentUser, start: datetime | None = None, end: datetime | None = None):
    a, b = _range(start, end)
    stmt = select(WeatherObservation).where(WeatherObservation.observed_at >= a, WeatherObservation.observed_at < b)
    return db.scalars(stmt.order_by(WeatherObservation.observed_at)).all()


@router.post("/weather", response_model=WeatherRead, status_code=status.HTTP_201_CREATED)
def add_weather(db: DbSession, _: CurrentUser, payload: WeatherCreate):
    obs = WeatherObservation(**payload.model_dump())
    db.add(obs)
    commit(db)
    db.refresh(obs)
    return obs


@router.get("/queues", response_model=list[QueueRead])
def list_queues(
    db: DbSession, _: CurrentUser, start: datetime | None = None, end: datetime | None = None,
    checkpoint: Checkpoint | None = None,
):
    a, b = _range(start, end)
    stmt = select(QueueSample).where(QueueSample.measured_at >= a, QueueSample.measured_at < b)
    if checkpoint:
        stmt = stmt.where(QueueSample.checkpoint == checkpoint)
    return db.scalars(stmt.order_by(QueueSample.measured_at)).all()


@router.post("/queues", response_model=QueueRead, status_code=status.HTTP_201_CREATED)
def add_queue_sample(db: DbSession, _: CurrentUser, payload: QueueCreate):
    sample = QueueSample(**payload.model_dump())
    db.add(sample)
    commit(db)
    db.refresh(sample)
    return sample
