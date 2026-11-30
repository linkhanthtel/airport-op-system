from pydantic import BaseModel, ConfigDict


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class GateRef(ORMModel):
    id: int
    code: str


class FlightRef(ORMModel):
    id: int
    flight_number: str


class StaffRef(ORMModel):
    id: int
    full_name: str


class UserRef(ORMModel):
    id: int
    full_name: str
