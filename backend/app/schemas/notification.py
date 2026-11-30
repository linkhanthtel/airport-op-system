from datetime import datetime

from app.models.enums import NotificationSeverity
from app.schemas.common import ORMModel, UserRef


class NotificationRead(ORMModel):
    id: int
    kind: str
    severity: NotificationSeverity
    title: str
    body: str | None
    link: str | None
    created_at: datetime
    acknowledged_at: datetime | None
    acknowledged_by: UserRef | None = None
