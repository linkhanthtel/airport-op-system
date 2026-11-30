from fastapi import APIRouter, status
from sqlalchemy import select

from app.api.deps import AdminUser, CurrentUser, DbSession, commit, get_or_404
from app.models import Gate
from app.models.enums import GateStatus
from app.schemas.gate import GateCreate, GateRead, GateUpdate

router = APIRouter(prefix="/gates", tags=["gates"])


@router.get("", response_model=list[GateRead])
def list_gates(
    db: DbSession, _: CurrentUser, terminal: str | None = None, status: GateStatus | None = None
):
    stmt = select(Gate).order_by(Gate.code)
    if terminal:
        stmt = stmt.where(Gate.terminal == terminal)
    if status:
        stmt = stmt.where(Gate.status == status)
    return db.scalars(stmt).all()


@router.post("", response_model=GateRead, status_code=status.HTTP_201_CREATED)
def create_gate(db: DbSession, _: CurrentUser, payload: GateCreate):
    gate = Gate(**payload.model_dump())
    db.add(gate)
    commit(db, f"Gate {payload.code} already exists")
    db.refresh(gate)
    return gate


@router.get("/{gate_id}", response_model=GateRead)
def get_gate(gate_id: int, db: DbSession, _: CurrentUser):
    return get_or_404(db, Gate, gate_id)


@router.patch("/{gate_id}", response_model=GateRead)
def update_gate(gate_id: int, db: DbSession, _: CurrentUser, payload: GateUpdate):
    gate = get_or_404(db, Gate, gate_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(gate, key, value)
    commit(db, "Gate code already exists")
    db.refresh(gate)
    return gate


@router.delete("/{gate_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_gate(gate_id: int, db: DbSession, _: AdminUser):
    db.delete(get_or_404(db, Gate, gate_id))
    commit(db)
