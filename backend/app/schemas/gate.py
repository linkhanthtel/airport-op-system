from pydantic import BaseModel, Field

from app.models.enums import GateStatus, GateType
from app.schemas.common import ORMModel


class GateBase(BaseModel):
    code: str = Field(min_length=1, max_length=10)
    terminal: str = Field(min_length=1, max_length=10)
    gate_type: GateType = GateType.GATE
    status: GateStatus = GateStatus.AVAILABLE


class GateCreate(GateBase):
    pass


class GateUpdate(BaseModel):
    code: str | None = Field(default=None, min_length=1, max_length=10)
    terminal: str | None = Field(default=None, min_length=1, max_length=10)
    gate_type: GateType | None = None
    status: GateStatus | None = None


class GateRead(ORMModel, GateBase):
    id: int
