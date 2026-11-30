from datetime import datetime

from fastapi import APIRouter
from pydantic import BaseModel

from app.api.deps import AdminUser, CurrentUser
from app.services.automation import RULES, runner

router = APIRouter(prefix="/automation", tags=["automation"])


class RuleInfo(BaseModel):
    key: str
    name: str
    description: str
    last_result: int | None


class AutomationStatus(BaseModel):
    enabled: bool
    interval_seconds: int
    last_run_at: datetime | None
    runs: int
    rules: list[RuleInfo]


def _status() -> AutomationStatus:
    s = runner.state
    return AutomationStatus(
        enabled=s.enabled,
        interval_seconds=s.interval_seconds,
        last_run_at=s.last_run_at,
        runs=s.runs,
        rules=[
            RuleInfo(key=r.key, name=r.name, description=r.description,
                     last_result=s.last_results.get(r.key))
            for r in RULES
        ],
    )


@router.get("", response_model=AutomationStatus)
def automation_status(_: CurrentUser):
    return _status()


@router.post("/run", response_model=AutomationStatus)
def run_now(_: AdminUser):
    """Run every rule immediately (admin only)."""
    runner.run_once()
    return _status()
