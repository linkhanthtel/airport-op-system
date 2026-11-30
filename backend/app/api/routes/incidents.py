from fastapi import APIRouter, status
from sqlalchemy import case, select

from app.api.deps import AdminUser, CurrentUser, DbSession, commit, get_or_404
from app.models import Incident
from app.models.enums import IncidentCategory, IncidentPriority, IncidentStatus
from app.schemas.incident import IncidentCreate, IncidentRead, IncidentUpdate

router = APIRouter(prefix="/incidents", tags=["incidents"])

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
    db.add(incident)
    commit(db, "Invalid flight, gate or staff reference")
    db.refresh(incident)
    return incident


@router.get("/{incident_id}", response_model=IncidentRead)
def get_incident(incident_id: int, db: DbSession, _: CurrentUser):
    return get_or_404(db, Incident, incident_id)


@router.patch("/{incident_id}", response_model=IncidentRead)
def update_incident(incident_id: int, db: DbSession, _: CurrentUser, payload: IncidentUpdate):
    incident = get_or_404(db, Incident, incident_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(incident, key, value)
    commit(db, "Invalid flight, gate or staff reference")
    db.refresh(incident)
    return incident


@router.delete("/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_incident(incident_id: int, db: DbSession, _: AdminUser):
    db.delete(get_or_404(db, Incident, incident_id))
    commit(db)
