"""Rule-based automation.

Each rule inspects current state, may take an action (e.g. mark a flight
delayed) and raises de-duplicated notifications. `run_rules` is a plain function
so it is easy to test and to trigger manually; `AutomationRunner` calls it
periodically in the API process.
"""

import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models import Flight, Incident, Shift
from app.models.enums import (
    FlightDirection,
    FlightStatus,
    IncidentPriority,
    IncidentStatus,
    NotificationSeverity as Sev,
)
from app.services.notifications import notify

log = logging.getLogger("airport_ops.automation")

ACTIVE = (FlightStatus.SCHEDULED, FlightStatus.DELAYED, FlightStatus.BOARDING)


@dataclass
class Rule:
    key: str
    name: str
    description: str
    fn: Callable[[Session, datetime], int]  # returns number of alerts/actions


def _overdue_flights(db: Session, now: datetime) -> int:
    grace = timedelta(minutes=settings.overdue_after_minutes)
    candidates = db.scalars(
        select(Flight).where(
            Flight.status.in_(ACTIVE),
            Flight.scheduled_time.between(now - timedelta(hours=12), now),
        )
    ).unique().all()
    hits = 0
    for f in candidates:
        if f.effective_time + grace > now:
            continue
        movement = "departed" if f.direction == FlightDirection.DEPARTURE else "arrived"
        action = ""
        if settings.auto_mark_delayed and f.status == FlightStatus.SCHEDULED:
            f.status = FlightStatus.DELAYED
            action = " Status changed to delayed automatically."
        created = notify(
            db,
            kind="flight_overdue",
            severity=Sev.WARNING,
            title=f"{f.flight_number} overdue: not yet {movement}",
            body=f"Expected {f.effective_time:%H:%M}, now {now:%H:%M}.{action} Update the flight's time or status.",
            link="/flights",
            dedupe_key=f"overdue:{f.id}:{f.effective_time:%Y%m%d%H%M}",
        )
        hits += bool(created) or bool(action)
    return hits


def _flights_without_gate(db: Session, now: datetime) -> int:
    horizon = now + timedelta(minutes=settings.unassigned_gate_lookahead_minutes)
    flights = db.scalars(
        select(Flight).where(
            Flight.gate_id.is_(None),
            Flight.status.in_(ACTIVE),
            Flight.scheduled_time.between(now - timedelta(hours=1), horizon),
        )
    ).unique().all()
    hits = 0
    for f in flights:
        hits += bool(notify(
            db,
            kind="gate_unassigned",
            severity=Sev.WARNING,
            title=f"{f.flight_number} has no gate assigned",
            body=f"{f.direction.value.capitalize()} at {f.effective_time:%H:%M} ({f.origin} to {f.destination}).",
            link="/flights",
            dedupe_key=f"nogate:{f.id}:{f.scheduled_time:%Y%m%d}",
        ))
    return hits


def _shift_reminders(db: Session, now: datetime) -> int:
    soon = now + timedelta(minutes=settings.shift_reminder_minutes)
    shifts = db.scalars(
        select(Shift).where(Shift.start_time > now, Shift.start_time <= soon)
    ).unique().all()
    hits = 0
    for s in shifts:
        flight = f", assigned to {s.flight.flight_number}" if s.flight else ""
        hits += bool(notify(
            db,
            kind="shift_starting",
            severity=Sev.INFO,
            title=f"{s.staff.full_name} starts at {s.start_time:%H:%M}",
            body=f"Shift {s.start_time:%H:%M} to {s.end_time:%H:%M}{flight}.",
            link="/staff",
            dedupe_key=f"shift:{s.id}:{s.start_time:%Y%m%d%H%M}",
        ))
    return hits


def _unassigned_urgent_incidents(db: Session, now: datetime) -> int:
    cutoff = now - timedelta(minutes=settings.unassigned_incident_minutes)
    incidents = db.scalars(
        select(Incident).where(
            Incident.assigned_staff_id.is_(None),
            Incident.status != IncidentStatus.RESOLVED,
            Incident.priority.in_([IncidentPriority.HIGH, IncidentPriority.CRITICAL]),
            Incident.created_at <= cutoff,
        )
    ).unique().all()
    hits = 0
    for i in incidents:
        hits += bool(notify(
            db,
            kind="incident_unassigned",
            severity=Sev.CRITICAL,
            title=f"Nobody assigned: {i.title}",
            body=f"{i.priority.value.capitalize()} incident open since {i.created_at:%H:%M}. Assign a staff member.",
            link="/incidents",
            dedupe_key=f"unassigned:{i.id}",
        ))
    return hits


RULES: list[Rule] = [
    Rule("flight_overdue", "Overdue flights",
         f"Flags flights more than {settings.overdue_after_minutes} min past their time without departing or arriving"
         + (", and marks scheduled ones as delayed." if settings.auto_mark_delayed else "."),
         _overdue_flights),
    Rule("gate_unassigned", "Flights without a gate",
         f"Alerts on flights in the next {settings.unassigned_gate_lookahead_minutes} min that have no gate.",
         _flights_without_gate),
    Rule("shift_starting", "Shift reminders",
         f"Reminds about shifts starting within {settings.shift_reminder_minutes} min.",
         _shift_reminders),
    Rule("incident_unassigned", "Unassigned urgent incidents",
         f"Escalates high and critical incidents left unassigned for {settings.unassigned_incident_minutes} min.",
         _unassigned_urgent_incidents),
]


def run_rules(db: Session, now: datetime | None = None) -> dict[str, int]:
    now = now or datetime.now().replace(microsecond=0)
    results: dict[str, int] = {}
    for rule in RULES:
        # One transaction per rule: a failing rule can't undo the others.
        try:
            results[rule.key] = rule.fn(db, now)
            db.commit()
        except Exception:
            db.rollback()
            log.exception("Automation rule %s failed", rule.key)
            results[rule.key] = -1
    return results


@dataclass
class RunnerState:
    enabled: bool = False
    interval_seconds: int = 60
    last_run_at: datetime | None = None
    last_results: dict[str, int] = field(default_factory=dict)
    runs: int = 0


class AutomationRunner:
    def __init__(self) -> None:
        self.state = RunnerState()
        self._task: asyncio.Task | None = None

    def run_once(self) -> dict[str, int]:
        with SessionLocal() as db:
            results = run_rules(db)
        self.state.last_run_at = datetime.now().replace(microsecond=0)
        self.state.last_results = results
        self.state.runs += 1
        return results

    async def _loop(self) -> None:
        while True:
            try:
                await asyncio.to_thread(self.run_once)
            except Exception:
                log.exception("Automation run failed")
            await asyncio.sleep(self.state.interval_seconds)

    def start(self) -> None:
        self.state.enabled = True
        self.state.interval_seconds = settings.automation_interval_seconds
        self._task = asyncio.create_task(self._loop(), name="automation")

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass


runner = AutomationRunner()
