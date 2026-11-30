from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Notification
from app.models.enums import NotificationSeverity
from app.services import channels

_PENDING = "_pending_notifications"


def notify(
    db: Session,
    *,
    kind: str,
    severity: NotificationSeverity,
    title: str,
    body: str | None = None,
    link: str | None = None,
    dedupe_key: str | None = None,
) -> Notification | None:
    """Queue a notification in the current transaction.

    Returns None (and does nothing) if `dedupe_key` was already used. Once the
    surrounding transaction commits, the notification is pushed to connected
    browsers and to the configured external channels (see db_events).
    """
    if dedupe_key and db.scalar(select(Notification.id).where(Notification.dedupe_key == dedupe_key)):
        return None
    pending = db.info.setdefault(_PENDING, [])
    if dedupe_key and any(n.dedupe_key == dedupe_key for n in pending):
        return None
    note = Notification(
        kind=kind, severity=severity, title=title, body=body, link=link, dedupe_key=dedupe_key
    )
    db.add(note)
    pending.append(note)
    return note


def _payload(note: Notification) -> dict:
    # Built from plain column values: no lazy loads are allowed inside after_commit.
    return {
        "id": note.id,
        "kind": note.kind,
        "severity": note.severity.value,
        "title": note.title,
        "body": note.body,
        "link": note.link,
        "created_at": note.created_at.isoformat() if note.created_at else None,
        "acknowledged_at": None,
        "acknowledged_by": None,
    }


def drain_committed(session: Session) -> list[dict]:
    """Called after commit: deliver queued notifications to external channels
    and return their payloads for the realtime broadcast."""
    payloads = [_payload(n) for n in session.info.pop(_PENDING, [])]
    for p in payloads:
        channels.dispatch(p)
    return payloads


def discard_pending(session: Session) -> None:
    session.info.pop(_PENDING, None)
