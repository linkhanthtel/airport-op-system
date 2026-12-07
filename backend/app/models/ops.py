"""Airside and terminal observations: weather reports and passenger queue samples."""

from datetime import datetime

from sqlalchemy import DateTime, Float, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import Checkpoint, db_enum


class WeatherObservation(Base):
    """Hourly surface weather at the airport (the fields of a METAR)."""

    __tablename__ = "weather_observations"

    id: Mapped[int] = mapped_column(primary_key=True)
    observed_at: Mapped[datetime] = mapped_column(DateTime, unique=True, index=True)
    wind_dir_deg: Mapped[int] = mapped_column(Integer)
    wind_kt: Mapped[int] = mapped_column(Integer)
    gust_kt: Mapped[int | None] = mapped_column(Integer)
    visibility_m: Mapped[int] = mapped_column(Integer)
    ceiling_ft: Mapped[int | None] = mapped_column(Integer)
    temperature_c: Mapped[float] = mapped_column(Float)
    qnh_hpa: Mapped[float] = mapped_column(Float)
    rain_mm: Mapped[float] = mapped_column(Float, default=0)
    condition: Mapped[str] = mapped_column(String(30))


class QueueSample(Base):
    """Measured waiting time at a passenger checkpoint, every 15 minutes."""

    __tablename__ = "queue_samples"
    __table_args__ = (UniqueConstraint("checkpoint", "measured_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    measured_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    checkpoint: Mapped[Checkpoint] = mapped_column(db_enum(Checkpoint))
    wait_minutes: Mapped[float] = mapped_column(Float)
    throughput: Mapped[int] = mapped_column(Integer)  # passengers processed in the 15 minutes
