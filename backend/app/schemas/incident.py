from datetime import datetime

from pydantic import BaseModel, Field

from app.models.enums import IncidentCategory, IncidentPriority, IncidentStatus
from app.schemas.common import FlightRef, GateRef, ORMModel, StaffRef, UserRef


class IncidentBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    category: IncidentCategory = IncidentCategory.OTHER
    priority: IncidentPriority = IncidentPriority.MEDIUM
    status: IncidentStatus = IncidentStatus.OPEN
    flight_id: int | None = None
    gate_id: int | None = None
    assigned_staff_id: int | None = None


class IncidentCreate(IncidentBase):
    pass


class IncidentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    category: IncidentCategory | None = None
    priority: IncidentPriority | None = None
    status: IncidentStatus | None = None
    flight_id: int | None = None
    gate_id: int | None = None
    assigned_staff_id: int | None = None


class IncidentRead(ORMModel, IncidentBase):
    id: int
    flight: FlightRef | None = None
    gate: GateRef | None = None
    assigned_staff: StaffRef | None = None
    reported_by: UserRef | None = None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None
