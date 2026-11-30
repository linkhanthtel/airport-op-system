from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enums import NotificationSeverity, db_enum
from app.models.user import User


class Notification(TimestampMixin, Base):
    """Operational alert shown in the console feed and pushed to external channels."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(40), index=True)
    severity: Mapped[NotificationSeverity] = mapped_column(db_enum(NotificationSeverity))
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str | None] = mapped_column(Text)
    link: Mapped[str | None] = mapped_column(String(200))  # frontend route, e.g. "/flights"
    # Rules use this to avoid re-alerting about the same situation.
    dedupe_key: Mapped[str | None] = mapped_column(String(120), unique=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime, index=True)
    acknowledged_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )

    acknowledged_by: Mapped[User | None] = relationship(lazy="joined")
