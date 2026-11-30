from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.enums import FlightDirection, FlightStatus
from app.schemas.common import GateRef, ORMModel


class FlightBase(BaseModel):
    flight_number: str = Field(min_length=2, max_length=10)
    airline: str = Field(min_length=1, max_length=80)
    direction: FlightDirection
    origin: str = Field(min_length=1, max_length=80)
    destination: str = Field(min_length=1, max_length=80)
    scheduled_time: datetime
    estimated_time: datetime | None = None
    status: FlightStatus = FlightStatus.SCHEDULED
    gate_id: int | None = None

    @field_validator("flight_number")
    @classmethod
    def normalize_flight_number(cls, v: str) -> str:
        return v.replace(" ", "").upper()


class FlightCreate(FlightBase):
    pass


class FlightUpdate(BaseModel):
    flight_number: str | None = Field(default=None, min_length=2, max_length=10)
    airline: str | None = None
    direction: FlightDirection | None = None
    origin: str | None = None
    destination: str | None = None
    scheduled_time: datetime | None = None
    estimated_time: datetime | None = None
    status: FlightStatus | None = None
    gate_id: int | None = None

    @field_validator("flight_number")
    @classmethod
    def normalize_flight_number(cls, v: str | None) -> str | None:
        return v.replace(" ", "").upper() if v else v


class FlightRead(ORMModel, FlightBase):
    id: int
    gate: GateRef | None = None
    updated_at: datetime
