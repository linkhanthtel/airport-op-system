from datetime import datetime, timedelta

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.core.config import settings
from app.models import Flight, Gate, Incident, Notification, Shift
from app.models.enums import GateStatus, IncidentStatus
from app.services import ai

router = APIRouter(prefix="/ai", tags=["ai"])


class AIStatus(BaseModel):
    enabled: bool
    model: str | None
    provider: str | None = None  # "anthropic" or "huggingface"
    demo: bool = False           # True for the free Hugging Face demo model


class TriageRequest(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str | None = Field(default=None, max_length=4000)


class OpsBriefResponse(ai.OpsBrief):
    generated_at: datetime


@router.get("/status", response_model=AIStatus)
def ai_status(_: CurrentUser):
    provider = settings.active_ai_provider
    return AIStatus(
        enabled=provider is not None, model=settings.active_ai_model,
        provider=provider, demo=provider == "huggingface",
    )


@router.post("/incidents/triage", response_model=ai.TriageResult)
def triage(payload: TriageRequest, _: CurrentUser):
    return ai.triage_incident(payload.title, payload.description)


def build_snapshot(db, now: datetime) -> dict:
    flights = db.scalars(
        select(Flight)
        .where(Flight.scheduled_time.between(now - timedelta(hours=2), now + timedelta(hours=6)))
        .order_by(Flight.scheduled_time)
    ).unique().all()
    shifts = db.scalars(select(Shift).where(Shift.start_time <= now, Shift.end_time > now)).unique().all()
    incidents = db.scalars(select(Incident).where(Incident.status != IncidentStatus.RESOLVED)).unique().all()
    gates_out = db.scalars(select(Gate).where(Gate.status != GateStatus.AVAILABLE)).all()
    alerts = db.scalars(
        select(Notification).where(Notification.acknowledged_at.is_(None))
        .order_by(Notification.created_at.desc()).limit(10)
    ).unique().all()

    on_shift: dict[str, list[str]] = {}
    for s in shifts:
        on_shift.setdefault(s.staff.role.value, []).append(s.staff.full_name)

    return {
        "current_time": now.isoformat(timespec="minutes"),
        "flights_window": "2 hours ago to 6 hours ahead",
        "flights": [
            {
                "flight": f.flight_number, "airline": f.airline, "direction": f.direction.value,
                "from": f.origin, "to": f.destination,
                "scheduled": f"{f.scheduled_time:%H:%M}",
                "estimated": f"{f.estimated_time:%H:%M}" if f.estimated_time else None,
                "status": f.status.value, "gate": f.gate.code if f.gate else None,
            }
            for f in flights
        ],
        "gates_out_of_service": [{"gate": g.code, "status": g.status.value} for g in gates_out],
        "open_incidents": [
            {
                "title": i.title, "priority": i.priority.value, "category": i.category.value,
                "status": i.status.value, "assigned_to": i.assigned_staff.full_name if i.assigned_staff else None,
                "opened": f"{i.created_at:%H:%M}",
            }
            for i in incidents
        ],
        "staff_on_shift_by_role": on_shift,
        "unacknowledged_alerts": [{"severity": n.severity.value, "title": n.title} for n in alerts],
    }


@router.post("/ops-brief", response_model=OpsBriefResponse)
def ops_brief(db: DbSession, _: CurrentUser):
    now = datetime.now().replace(second=0, microsecond=0)
    brief = ai.ops_brief(build_snapshot(db, now))
    return OpsBriefResponse(**brief.model_dump(), generated_at=now)
