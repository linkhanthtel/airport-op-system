from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enums import db_enum, FlightDirection, FlightStatus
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

    gate: Mapped[Gate | None] = relationship(lazy="joined")

    @property
    def effective_time(self) -> datetime:
        return self.estimated_time or self.scheduled_time
