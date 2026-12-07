from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enums import db_enum, DelayReason, FlightDirection, FlightStatus
from app.models.gate import Gate


class Flight(TimestampMixin, Base):
    __tablename__ = "flights"

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_number: Mapped[str] = mapped_column(String(10), index=True)
    airline: Mapped[str] = mapped_column(String(80))
    direction: Mapped[FlightDirection] = mapped_column(
        db_enum(FlightDirection, 10)
    )
    origin: Mapped[str] = mapped_column(String(80))
    destination: Mapped[str] = mapped_column(String(80))
    scheduled_time: Mapped[datetime] = mapped_column(DateTime, index=True)
    estimated_time: Mapped[datetime | None] = mapped_column(DateTime)
    status: Mapped[FlightStatus] = mapped_column(
        db_enum(FlightStatus), default=FlightStatus.SCHEDULED
    )
    gate_id: Mapped[int | None] = mapped_column(
        ForeignKey("gates.id", ondelete="SET NULL"), index=True
    )

    # Operational detail (optional; filled in as the flight progresses).
    aircraft_type: Mapped[str | None] = mapped_column(String(12))
    seats: Mapped[int | None] = mapped_column(Integer)
    passengers: Mapped[int | None] = mapped_column(Integer)
    bags: Mapped[int | None] = mapped_column(Integer)
    runway: Mapped[str | None] = mapped_column(String(4))
    taxi_minutes: Mapped[int | None] = mapped_column(Integer)
    # Departures: minutes the aircraft spent on the ground before this flight.
    turnaround_minutes: Mapped[int | None] = mapped_column(Integer)
    delay_reason: Mapped[DelayReason | None] = mapped_column(db_enum(DelayReason))

    gate: Mapped[Gate | None] = relationship(lazy="joined")

    @property
    def effective_time(self) -> datetime:
        return self.estimated_time or self.scheduled_time
