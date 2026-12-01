from datetime import datetime

from fastapi import APIRouter, status
from sqlalchemy import case, select

from app.api.deps import AdminUser, CurrentUser, DbSession, commit, get_or_404
from app.models import Incident
from app.models.enums import (
    IncidentCategory,
    IncidentPriority,
    IncidentStatus,
    NotificationSeverity,
)
from app.schemas.incident import IncidentCreate, IncidentRead, IncidentUpdate
from app.services.notifications import notify

router = APIRouter(prefix="/incidents", tags=["incidents"])

ALERT_PRIORITIES = {
    IncidentPriority.CRITICAL: NotificationSeverity.CRITICAL,
    IncidentPriority.HIGH: NotificationSeverity.WARNING,
}


def _track_resolution(incident: Incident) -> None:
    if incident.status == IncidentStatus.RESOLVED:
        incident.resolved_at = incident.resolved_at or datetime.now()
    else:
        incident.resolved_at = None


def _alert_if_urgent(db, incident: Incident) -> None:
    severity = ALERT_PRIORITIES.get(incident.priority)
    if severity is None or incident.status == IncidentStatus.RESOLVED:
        return
    notify(
        db,
        kind="incident_reported",
        severity=severity,
        title=f"{incident.priority.value.capitalize()} incident: {incident.title}",
        body=incident.description,
        link="/incidents",
        dedupe_key=f"incident:{incident.id}:{incident.priority.value}",
    )

PRIORITY_ORDER = case(
    {"critical": 0, "high": 1, "medium": 2, "low": 3}, value=Incident.priority, else_=4
)


@router.get("", response_model=list[IncidentRead])
def list_incidents(
    db: DbSession,
    _: CurrentUser,
    status: IncidentStatus | None = None,
    priority: IncidentPriority | None = None,
    category: IncidentCategory | None = None,
    open_only: bool = False,
):
    stmt = select(Incident).order_by(PRIORITY_ORDER, Incident.created_at.desc())
    if status:
        stmt = stmt.where(Incident.status == status)
    if open_only:
        stmt = stmt.where(Incident.status != IncidentStatus.RESOLVED)
    if priority:
        stmt = stmt.where(Incident.priority == priority)
    if category:
        stmt = stmt.where(Incident.category == category)
    return db.scalars(stmt).unique().all()


@router.post("", response_model=IncidentRead, status_code=status.HTTP_201_CREATED)
def create_incident(db: DbSession, user: CurrentUser, payload: IncidentCreate):
    incident = Incident(**payload.model_dump(), reported_by_id=user.id)
    _track_resolution(incident)
    db.add(incident)
    db.flush()  # assigns the id used for alert de-duplication
    _alert_if_urgent(db, incident)
    commit(db, "Invalid flight, gate or staff reference")
    db.refresh(incident)
    return incident


@router.get("/{incident_id}", response_model=IncidentRead)
def get_incident(incident_id: int, db: DbSession, _: CurrentUser):
    return get_or_404(db, Incident, incident_id)


@router.patch("/{incident_id}", response_model=IncidentRead)
def update_incident(incident_id: int, db: DbSession, _: CurrentUser, payload: IncidentUpdate):
    incident = get_or_404(db, Incident, incident_id)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(incident, key, value)
    if "status" in data:
        _track_resolution(incident)
    if "priority" in data:
        _alert_if_urgent(db, incident)
    commit(db, "Invalid flight, gate or staff reference")
    db.refresh(incident)
    return incident


@router.delete("/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_incident(incident_id: int, db: DbSession, _: AdminUser):
    db.delete(get_or_404(db, Incident, incident_id))
    commit(db)
