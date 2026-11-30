from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, status
from sqlalchemy import or_, select

from app.api.deps import AdminUser, CurrentUser, DbSession, commit, get_or_404
from app.models import Flight
from app.models.enums import FlightDirection, FlightStatus
from app.schemas.flight import FlightCreate, FlightRead, FlightUpdate
from app.services.scheduling import validate_gate_assignment

router = APIRouter(prefix="/flights", tags=["flights"])


@router.get("", response_model=list[FlightRead])
def list_flights(
    db: DbSession,
    _: CurrentUser,
    day: date | None = None,
    direction: FlightDirection | None = None,
    status: FlightStatus | None = None,
    gate_id: int | None = None,
    q: str | None = None,
):
    stmt = select(Flight).order_by(Flight.scheduled_time)
    if day:
        start = datetime.combine(day, time.min)
        stmt = stmt.where(Flight.scheduled_time >= start, Flight.scheduled_time < start + timedelta(days=1))
    if direction:
        stmt = stmt.where(Flight.direction == direction)
    if status:
        stmt = stmt.where(Flight.status == status)
    if gate_id:
        stmt = stmt.where(Flight.gate_id == gate_id)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(
                Flight.flight_number.ilike(like),
                Flight.airline.ilike(like),
                Flight.origin.ilike(like),
                Flight.destination.ilike(like),
            )
        )
    return db.scalars(stmt).unique().all()


@router.post("", response_model=FlightRead, status_code=status.HTTP_201_CREATED)
def create_flight(db: DbSession, _: CurrentUser, payload: FlightCreate):
    flight = Flight(**payload.model_dump())
    validate_gate_assignment(db, flight)
    db.add(flight)
    commit(db)
    db.refresh(flight)
    return flight


@router.get("/{flight_id}", response_model=FlightRead)
def get_flight(flight_id: int, db: DbSession, _: CurrentUser):
    return get_or_404(db, Flight, flight_id)


@router.patch("/{flight_id}", response_model=FlightRead)
def update_flight(flight_id: int, db: DbSession, _: CurrentUser, payload: FlightUpdate):
    flight = get_or_404(db, Flight, flight_id)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(flight, key, value)
    if data.keys() & {"gate_id", "scheduled_time", "estimated_time", "direction", "status"}:
        with db.no_autoflush:
            validate_gate_assignment(db, flight)
    commit(db)
    db.refresh(flight)
    return flight


@router.delete("/{flight_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_flight(flight_id: int, db: DbSession, _: AdminUser):
    db.delete(get_or_404(db, Flight, flight_id))
    commit(db)
