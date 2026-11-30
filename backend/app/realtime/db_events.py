"""Broadcast which resources changed whenever any session commits.

This covers API requests and the automation runner alike, so the UI stays in
sync without every route having to remember to publish.
"""

from sqlalchemy import event
from sqlalchemy.orm import Session

from app.realtime.broker import broker
from app.services.notifications import discard_pending, drain_committed

_KEY = "_changed_tables"


@event.listens_for(Session, "after_flush")
def _collect(session: Session, _ctx) -> None:
    changed = session.info.setdefault(_KEY, set())
    for obj in (*session.new, *session.dirty, *session.deleted):
        table = getattr(obj, "__tablename__", None)
        if table:
            changed.add(table)


@event.listens_for(Session, "after_commit")
def _publish(session: Session) -> None:
    for note in drain_committed(session):
        broker.publish({"type": "notification", "notification": note})
    changed = session.info.pop(_KEY, None)
    if changed:
        broker.publish({"type": "changed", "resources": sorted(changed)})


@event.listens_for(Session, "after_rollback")
def _discard(session: Session) -> None:
    session.info.pop(_KEY, None)
    discard_pending(session)
