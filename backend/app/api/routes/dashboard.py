from datetime import datetime, time, timedelta

from fastapi import APIRouter
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.api.routes.incidents import PRIORITY_ORDER
from app.models import Flight, Gate, Incident, Shift
from app.models.enums import FlightStatus, GateStatus, IncidentStatus
from app.schemas.dashboard import DashboardSummary
from app.services.scheduling import gate_window

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

FINISHED = (FlightStatus.DEPARTED, FlightStatus.ARRIVED, FlightStatus.CANCELLED)


@router.get("/summary", response_model=DashboardSummary)
def summary(db: DbSession, _: CurrentUser):
    now = datetime.now().replace(microsecond=0)
    day_start = datetime.combine(now.date(), time.min)
    day_end = day_start + timedelta(days=1)

    todays = db.scalars(
        select(Flight).where(Flight.scheduled_time >= day_start, Flight.scheduled_time < day_end)
    ).unique().all()

    by_status: dict[str, int] = {s.value: 0 for s in FlightStatus}
    gates_in_use: set[int] = set()
    for f in todays:
        by_status[f.status.value] += 1
        if f.gate_id and f.status != FlightStatus.CANCELLED:
            start, end = gate_window(f.effective_time, f.direction)
            if start <= now < end:
                gates_in_use.add(f.gate_id)

    upcoming = db.scalars(
        select(Flight)
        .where(Flight.scheduled_time >= now - timedelta(minutes=30), Flight.status.not_in(FINISHED))
        .order_by(Flight.scheduled_time)
        .limit(8)
    ).unique().all()

    incidents_by_priority = dict(
        db.execute(
            select(Incident.priority, func.count())
            .where(Incident.status != IncidentStatus.RESOLVED)
            .group_by(Incident.priority)
        ).all()
    )

    recent_incidents = db.scalars(
        select(Incident)
        .where(Incident.status != IncidentStatus.RESOLVED)
        .order_by(PRIORITY_ORDER, Incident.created_at.desc())
        .limit(5)
    ).unique().all()

    return DashboardSummary(
        flights_today=len(todays),
        flights_by_status=by_status,
        gates_total=db.scalar(select(func.count()).select_from(Gate)) or 0,
        gates_available=db.scalar(
            select(func.count()).select_from(Gate).where(Gate.status == GateStatus.AVAILABLE)
        ) or 0,
        gates_in_use_now=len(gates_in_use),
        staff_on_shift_now=db.scalar(
            select(func.count(func.distinct(Shift.staff_id))).where(
                Shift.start_time <= now, Shift.end_time > now
            )
        ) or 0,
        open_incidents=sum(incidents_by_priority.values()),
        incidents_by_priority={str(k.value if hasattr(k, "value") else k): v for k, v in incidents_by_priority.items()},
        upcoming_flights=upcoming,
        recent_incidents=recent_incidents,
    )
