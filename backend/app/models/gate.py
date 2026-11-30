from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin
from app.models.enums import db_enum, GateStatus, GateType


class Gate(TimestampMixin, Base):
    __tablename__ = "gates"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(10), unique=True, index=True)
    terminal: Mapped[str] = mapped_column(String(10))
    gate_type: Mapped[GateType] = mapped_column(
        db_enum(GateType, 10), default=GateType.GATE
    )
    status: Mapped[GateStatus] = mapped_column(
        db_enum(GateStatus), default=GateStatus.AVAILABLE
    )
