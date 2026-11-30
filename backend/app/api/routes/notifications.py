from datetime import datetime

from fastapi import APIRouter
from sqlalchemy import func, select, update

from app.api.deps import CurrentUser, DbSession, commit, get_or_404
from app.models import Notification
from app.models.enums import NotificationSeverity
from app.schemas.notification import NotificationRead

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationRead])
def list_notifications(
    db: DbSession,
    _: CurrentUser,
    unacknowledged: bool = False,
    severity: NotificationSeverity | None = None,
    limit: int = 50,
):
    stmt = select(Notification).order_by(Notification.created_at.desc(), Notification.id.desc())
    if unacknowledged:
        stmt = stmt.where(Notification.acknowledged_at.is_(None))
    if severity:
        stmt = stmt.where(Notification.severity == severity)
    return db.scalars(stmt.limit(min(limit, 200))).unique().all()


@router.get("/count")
def unacknowledged_count(db: DbSession, _: CurrentUser) -> dict[str, int]:
    count = db.scalar(
        select(func.count()).select_from(Notification).where(Notification.acknowledged_at.is_(None))
    )
    return {"unacknowledged": count or 0}


@router.post("/{notification_id}/ack", response_model=NotificationRead)
def acknowledge(notification_id: int, db: DbSession, user: CurrentUser):
    note = get_or_404(db, Notification, notification_id)
    if note.acknowledged_at is None:
        note.acknowledged_at = datetime.now()
        note.acknowledged_by_id = user.id
        commit(db)
        db.refresh(note)
    return note


@router.post("/ack-all")
def acknowledge_all(db: DbSession, user: CurrentUser) -> dict[str, int]:
    result = db.execute(
        update(Notification)
        .where(Notification.acknowledged_at.is_(None))
        .values(acknowledged_at=datetime.now(), acknowledged_by_id=user.id)
    )
    # Bulk UPDATE skips the ORM flush hooks, so flag the change for the broadcast.
    db.info.setdefault("_changed_tables", set()).add("notifications")
    commit(db)
    return {"acknowledged": result.rowcount}
