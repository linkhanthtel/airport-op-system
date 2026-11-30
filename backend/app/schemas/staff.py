from datetime import datetime

from pydantic import BaseModel, Field, model_validator

from app.models.enums import StaffRole
from app.schemas.common import FlightRef, ORMModel, StaffRef


class StaffBase(BaseModel):
    employee_id: str = Field(min_length=1, max_length=20)
    full_name: str = Field(min_length=1, max_length=120)
    role: StaffRole
    phone: str | None = Field(default=None, max_length=30)
    is_active: bool = True


class StaffCreate(StaffBase):
    pass


class StaffUpdate(BaseModel):
    employee_id: str | None = Field(default=None, min_length=1, max_length=20)
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    role: StaffRole | None = None
    phone: str | None = None
    is_active: bool | None = None


class StaffRead(ORMModel, StaffBase):
    id: int


class ShiftBase(BaseModel):
    staff_id: int
    start_time: datetime
    end_time: datetime
    flight_id: int | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def check_times(self):
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self


class ShiftCreate(ShiftBase):
    pass


class ShiftUpdate(BaseModel):
    staff_id: int | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    flight_id: int | None = None
    notes: str | None = None


class ShiftRead(ORMModel):
    id: int
    staff_id: int
    start_time: datetime
    end_time: datetime
    flight_id: int | None
    notes: str | None
    staff: StaffRef
    flight: FlightRef | None = None
