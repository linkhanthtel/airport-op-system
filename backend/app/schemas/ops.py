from datetime import datetime

from pydantic import BaseModel, Field

from app.models.enums import Checkpoint
from app.schemas.common import ORMModel


class WeatherCreate(BaseModel):
    observed_at: datetime
    wind_dir_deg: int = Field(ge=0, le=360)
    wind_kt: int = Field(ge=0, le=150)
    gust_kt: int | None = Field(default=None, ge=0, le=200)
    visibility_m: int = Field(ge=0, le=10000)
    ceiling_ft: int | None = Field(default=None, ge=0, le=50000)
    temperature_c: float = Field(ge=-60, le=60)
    qnh_hpa: float = Field(ge=900, le=1100)
    rain_mm: float = Field(default=0, ge=0, le=500)
    condition: str = Field(min_length=1, max_length=30)


class WeatherRead(ORMModel, WeatherCreate):
    id: int


class QueueCreate(BaseModel):
    measured_at: datetime
    checkpoint: Checkpoint
    wait_minutes: float = Field(ge=0, le=600)
    throughput: int = Field(ge=0, le=5000)


class QueueRead(ORMModel, QueueCreate):
    id: int
