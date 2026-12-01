from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enums import db_enum, IncidentCategory, IncidentPriority, IncidentStatus
from app.models.flight import Flight
from app.models.gate import Gate
from app.models.staff import Staff
from app.models.user import User


class Incident(TimestampMixin, Base):
    __tablename__ = "incidents"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    category: Mapped[IncidentCategory] = mapped_column(
        db_enum(IncidentCategory), default=IncidentCategory.OTHER
    )
    priority: Mapped[IncidentPriority] = mapped_column(
        db_enum(IncidentPriority), default=IncidentPriority.MEDIUM
    )
    status: Mapped[IncidentStatus] = mapped_column(
        db_enum(IncidentStatus), default=IncidentStatus.OPEN, index=True
    )
    flight_id: Mapped[int | None] = mapped_column(ForeignKey("flights.id", ondelete="SET NULL"))
    gate_id: Mapped[int | None] = mapped_column(ForeignKey("gates.id", ondelete="SET NULL"))
    assigned_staff_id: Mapped[int | None] = mapped_column(
        ForeignKey("staff.id", ondelete="SET NULL")
    )
    reported_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    # Set when the incident moves to "resolved", cleared if it is reopened.
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, index=True)

    flight: Mapped[Flight | None] = relationship(lazy="joined")
    gate: Mapped[Gate | None] = relationship(lazy="joined")
    assigned_staff: Mapped[Staff | None] = relationship(lazy="joined")
    reported_by: Mapped[User | None] = relationship(lazy="joined")
