"""Business rules for gate assignment and staff shifts."""

from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Flight, Gate, Shift
from app.models.enums import FlightDirection, FlightStatus, GateStatus


def gate_window(time: datetime, direction: FlightDirection) -> tuple[datetime, datetime]:
    """Departures occupy the gate *before* their time, arrivals *after*."""
    occupancy = timedelta(minutes=settings.gate_occupancy_minutes)
    if direction == FlightDirection.DEPARTURE:
        return time - occupancy, time
    return time, time + occupancy


def _overlaps(a: tuple[datetime, datetime], b: tuple[datetime, datetime]) -> bool:
    return a[0] < b[1] and b[0] < a[1]


def find_gate_conflict(
    db: Session,
    *,
    gate_id: int,
    time: datetime,
    direction: FlightDirection,
    exclude_flight_id: int | None = None,
) -> Flight | None:
    window = gate_window(time, direction)
    # Coarse pre-filter in SQL, exact overlap check in Python.
    margin = timedelta(hours=24)
    stmt = select(Flight).where(
        Flight.gate_id == gate_id,
        Flight.status != FlightStatus.CANCELLED,
        Flight.scheduled_time.between(time - margin, time + margin),
    )
    if exclude_flight_id is not None:
        stmt = stmt.where(Flight.id != exclude_flight_id)

    for other in db.scalars(stmt).unique():
        if _overlaps(window, gate_window(other.effective_time, other.direction)):
            return other
    return None


def validate_gate_assignment(db: Session, flight: Flight) -> None:
    """Raise 409/400 if the flight's gate is unusable or double-booked."""
    if flight.gate_id is None or flight.status == FlightStatus.CANCELLED:
        return
    gate = db.get(Gate, flight.gate_id)
    if gate is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Gate not found")
    if gate.status != GateStatus.AVAILABLE:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Gate {gate.code} is {gate.status.value}")
    conflict = find_gate_conflict(
        db,
        gate_id=flight.gate_id,
        time=flight.effective_time,
        direction=flight.direction,
        exclude_flight_id=flight.id,
    )
    if conflict:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Gate {gate.code} is already assigned to {conflict.flight_number} "
            f"at {conflict.effective_time:%Y-%m-%d %H:%M}",
        )


def validate_shift(db: Session, shift: Shift) -> None:
    if shift.end_time <= shift.start_time:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "end_time must be after start_time")
    stmt = select(Shift).where(
        Shift.staff_id == shift.staff_id,
        Shift.start_time < shift.end_time,
        Shift.end_time > shift.start_time,
    )
    if shift.id is not None:
        stmt = stmt.where(Shift.id != shift.id)
    clash = db.scalars(stmt).unique().first()
    if clash:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Staff member already has a shift {clash.start_time:%Y-%m-%d %H:%M}"
            f"–{clash.end_time:%H:%M}",
        )
