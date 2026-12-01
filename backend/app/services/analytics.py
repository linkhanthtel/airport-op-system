"""Operational statistics for the dashboard and analytics page.

Computed in Python over a bounded date range: simple, portable between SQLite
and PostgreSQL, and fast enough for one airport's volume. Move the heavy parts
to SQL aggregates (or a materialised view) if volumes grow.
"""

from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from statistics import mean

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Flight, Gate, Incident, Shift
from app.models.enums import FlightDirection, FlightStatus, IncidentCategory, StaffRole
from app.services.scheduling import gate_window

ON_TIME_MINUTES = 15
COMPLETED = (FlightStatus.DEPARTED, FlightStatus.ARRIVED)


def delay_minutes(f: Flight) -> float:
    if not f.estimated_time:
        return 0.0
    return max(0.0, (f.estimated_time - f.scheduled_time).total_seconds() / 60)


def _pct(part: int, whole: int) -> float | None:
    return round(100 * part / whole, 1) if whole else None


def _avg(values: list[float], digits: int = 1) -> float | None:
    return round(mean(values), digits) if values else None


def _kpis(flights: list[Flight], incidents_opened: list[Incident], resolved: list[Incident]) -> dict:
    completed = [f for f in flights if f.status in COMPLETED]
    delays = [delay_minutes(f) for f in completed]
    return {
        "flights": len(flights),
        "completed": len(completed),
        "on_time_pct": _pct(sum(d <= ON_TIME_MINUTES for d in delays), len(completed)),
        "avg_delay_min": _avg(delays),
        "cancelled": sum(f.status == FlightStatus.CANCELLED for f in flights),
        "incidents_opened": len(incidents_opened),
        "avg_resolution_hours": _avg(
            [(i.resolved_at - i.created_at).total_seconds() / 3600 for i in resolved]
        ),
    }


def _in(dt: datetime | None, start: datetime, end: datetime) -> bool:
    return dt is not None and start <= dt < end


def period_summary(db: Session, days: int, today: date | None = None) -> dict:
    today = today or date.today()
    end = datetime.combine(today + timedelta(days=1), time.min)
    start = end - timedelta(days=days)
    prev_start = start - timedelta(days=days)

    flights = db.scalars(
        select(Flight).where(Flight.scheduled_time >= prev_start, Flight.scheduled_time < end)
    ).unique().all()
    incidents = db.scalars(
        select(Incident).where(
            (Incident.created_at >= prev_start) | (Incident.resolved_at >= prev_start)
        )
    ).unique().all()

    cur_f = [f for f in flights if f.scheduled_time >= start]
    prev_f = [f for f in flights if f.scheduled_time < start]

    def opened(a, b):
        return [i for i in incidents if _in(i.created_at, a, b)]

    def resolved(a, b):
        return [i for i in incidents if _in(i.resolved_at, a, b) and i.created_at]

    # --- daily series ---------------------------------------------------------
    daily = []
    for n in range(days):
        d0 = start + timedelta(days=n)
        d1 = d0 + timedelta(days=1)
        day_f = [f for f in cur_f if d0 <= f.scheduled_time < d1]
        completed = [f for f in day_f if f.status in COMPLETED]
        on_time = sum(delay_minutes(f) <= ON_TIME_MINUTES for f in completed)
        daily.append({
            "date": d0.date().isoformat(),
            "flights": len(day_f),
            "on_time": on_time,
            "delayed": len(completed) - on_time,
            "cancelled": sum(f.status == FlightStatus.CANCELLED for f in day_f),
            "on_time_pct": _pct(on_time, len(completed)),
            "avg_delay_min": _avg([delay_minutes(f) for f in completed]),
            "incidents_opened": len(opened(d0, d1)),
            "incidents_resolved": len(resolved(d0, d1)),
        })

    # --- breakdowns (current period) -----------------------------------------
    completed = [f for f in cur_f if f.status in COMPLETED]
    by_airline: dict[str, list[float]] = defaultdict(list)
    by_hour: dict[int, list[float]] = defaultdict(list)
    for f in completed:
        by_airline[f.airline].append(delay_minutes(f))
        by_hour[f.scheduled_time.hour].append(delay_minutes(f))

    delay_by_airline = sorted(
        (
            {
                "airline": airline,
                "flights": len(ds),
                "avg_delay_min": _avg(ds),
                "on_time_pct": _pct(sum(d <= ON_TIME_MINUTES for d in ds), len(ds)),
            }
            for airline, ds in by_airline.items()
        ),
        key=lambda r: (-r["avg_delay_min"], r["airline"]),
    )

    routes = Counter(
        f.origin if f.direction == FlightDirection.ARRIVAL else f.destination
        for f in cur_f if f.status != FlightStatus.CANCELLED
    )
    cur_opened = opened(start, end)
    categories = Counter(i.category.value for i in cur_opened)
    priorities = Counter(i.priority.value for i in cur_opened)

    return {
        "period": {"start": start.date().isoformat(), "end": today.isoformat(), "days": days},
        "on_time_threshold_min": ON_TIME_MINUTES,
        "kpis": _kpis(cur_f, cur_opened, resolved(start, end)),
        "previous": _kpis(prev_f, opened(prev_start, start), resolved(prev_start, start)),
        "daily": daily,
        "delay_by_airline": delay_by_airline,
        "delay_by_hour": [
            {"hour": h, "flights": len(by_hour.get(h, [])), "avg_delay_min": _avg(by_hour.get(h, [])) or 0}
            for h in range(24)
        ],
        "busiest_routes": [{"route": r, "flights": n} for r, n in routes.most_common(8)],
        "incidents_by_category": sorted(
            ({"category": c.value, "count": categories.get(c.value, 0)} for c in IncidentCategory),
            key=lambda r: -r["count"],
        ),
        "incidents_by_priority": [
            {"priority": p, "count": priorities.get(p, 0)} for p in ("critical", "high", "medium", "low")
        ],
    }


def _merge(intervals: list[tuple[datetime, datetime]]) -> list[tuple[datetime, datetime]]:
    merged: list[list[datetime]] = []
    for a, b in sorted(intervals):
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return [(a, b) for a, b in merged]


def today_summary(db: Session, today: date | None = None) -> dict:
    today = today or date.today()
    day0 = datetime.combine(today, time.min)
    day1 = day0 + timedelta(days=1)

    flights = db.scalars(
        select(Flight).where(Flight.scheduled_time >= day0, Flight.scheduled_time < day1)
    ).unique().all()
    active = [f for f in flights if f.status != FlightStatus.CANCELLED]

    movements = [{"hour": h, "arrivals": 0, "departures": 0} for h in range(24)]
    for f in active:
        t = f.effective_time
        if day0 <= t < day1:
            key = "arrivals" if f.direction == FlightDirection.ARRIVAL else "departures"
            movements[t.hour][key] += 1

    # Gate utilisation: share of the day each gate is held by a flight.
    windows: dict[int, list[tuple[datetime, datetime]]] = defaultdict(list)
    counts: Counter = Counter()
    for f in active:
        if f.gate_id:
            a, b = gate_window(f.effective_time, f.direction)
            windows[f.gate_id].append((max(a, day0), min(b, day1)))
            counts[f.gate_id] += 1
    gates = db.scalars(select(Gate).order_by(Gate.code)).all()
    utilisation = []
    for g in gates:
        busy = sum((b - a).total_seconds() for a, b in _merge(windows.get(g.id, [])) if b > a) / 60
        utilisation.append({
            "gate": g.code, "terminal": g.terminal, "status": g.status.value,
            "flights": counts.get(g.id, 0), "occupied_minutes": round(busy),
            "utilisation_pct": round(100 * busy / (24 * 60), 1),
        })

    # Staff coverage: people on duty per role for each hour of the day.
    shifts = db.scalars(
        select(Shift).where(Shift.start_time < day1, Shift.end_time > day0)
    ).unique().all()
    roles = [r.value for r in StaffRole]
    coverage = {r: [0] * 24 for r in roles}
    for s in shifts:
        if not s.staff.is_active:
            continue
        for h in range(24):
            h0 = day0 + timedelta(hours=h)
            if s.start_time < h0 + timedelta(hours=1) and s.end_time > h0:
                coverage[s.staff.role.value][h] += 1

    return {
        "date": today.isoformat(),
        "movements_by_hour": movements,
        "gate_utilisation": utilisation,
        "staff_coverage": {"roles": roles, "hours": list(range(24)), "counts": [coverage[r] for r in roles]},
    }
