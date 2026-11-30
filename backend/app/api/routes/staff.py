from datetime import datetime

from fastapi import APIRouter, status
from sqlalchemy import or_, select

from app.api.deps import AdminUser, CurrentUser, DbSession, commit, get_or_404
from app.models import Shift, Staff
from app.models.enums import StaffRole
from app.schemas.staff import (
    ShiftCreate,
    ShiftRead,
    ShiftUpdate,
    StaffCreate,
    StaffRead,
    StaffUpdate,
)
from app.services.scheduling import validate_shift

router = APIRouter(tags=["staff"])


# ---- Staff -----------------------------------------------------------------

@router.get("/staff", response_model=list[StaffRead])
def list_staff(
    db: DbSession,
    _: CurrentUser,
    role: StaffRole | None = None,
    active: bool | None = None,
    q: str | None = None,
):
    stmt = select(Staff).order_by(Staff.full_name)
    if role:
        stmt = stmt.where(Staff.role == role)
    if active is not None:
        stmt = stmt.where(Staff.is_active == active)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Staff.full_name.ilike(like), Staff.employee_id.ilike(like)))
    return db.scalars(stmt).all()


@router.post("/staff", response_model=StaffRead, status_code=status.HTTP_201_CREATED)
def create_staff(db: DbSession, _: CurrentUser, payload: StaffCreate):
    member = Staff(**payload.model_dump())
    db.add(member)
    commit(db, f"Employee ID {payload.employee_id} already exists")
    db.refresh(member)
    return member


@router.patch("/staff/{staff_id}", response_model=StaffRead)
def update_staff(staff_id: int, db: DbSession, _: CurrentUser, payload: StaffUpdate):
    member = get_or_404(db, Staff, staff_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(member, key, value)
    commit(db, "Employee ID already exists")
    db.refresh(member)
    return member


@router.delete("/staff/{staff_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_staff(staff_id: int, db: DbSession, _: AdminUser):
    db.delete(get_or_404(db, Staff, staff_id))
    commit(db)


# ---- Shifts ----------------------------------------------------------------

@router.get("/shifts", response_model=list[ShiftRead])
def list_shifts(
    db: DbSession,
    _: CurrentUser,
    staff_id: int | None = None,
    start: datetime | None = None,
    end: datetime | None = None,
):
    """Shifts overlapping [start, end) if given."""
    stmt = select(Shift).order_by(Shift.start_time)
    if staff_id:
        stmt = stmt.where(Shift.staff_id == staff_id)
    if start:
        stmt = stmt.where(Shift.end_time > start)
    if end:
        stmt = stmt.where(Shift.start_time < end)
    return db.scalars(stmt).unique().all()


@router.post("/shifts", response_model=ShiftRead, status_code=status.HTTP_201_CREATED)
def create_shift(db: DbSession, _: CurrentUser, payload: ShiftCreate):
    get_or_404(db, Staff, payload.staff_id)
    shift = Shift(**payload.model_dump())
    validate_shift(db, shift)
    db.add(shift)
    commit(db, "Invalid staff or flight reference")
    db.refresh(shift)
    return shift


@router.patch("/shifts/{shift_id}", response_model=ShiftRead)
def update_shift(shift_id: int, db: DbSession, _: CurrentUser, payload: ShiftUpdate):
    shift = get_or_404(db, Shift, shift_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(shift, key, value)
    with db.no_autoflush:
        validate_shift(db, shift)
    commit(db, "Invalid staff or flight reference")
    db.refresh(shift)
    return shift


@router.delete("/shifts/{shift_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shift(shift_id: int, db: DbSession, _: CurrentUser):
    db.delete(get_or_404(db, Shift, shift_id))
    commit(db)
