from datetime import date, datetime, timedelta

from app.models import Flight, Gate, Incident, Shift, Staff
from app.models.enums import (
    FlightDirection as D,
    FlightStatus as FS,
    IncidentCategory,
    IncidentPriority,
    IncidentStatus,
    StaffRole,
)
from app.services.analytics import period_summary, today_summary

TODAY = date(2030, 1, 10)


def _at(days_ago, hh, mm=0):
    return datetime.combine(TODAY - timedelta(days=days_ago), datetime.min.time()) + timedelta(hours=hh, minutes=mm)


def _flight(db, number, sched, delay=0, status=FS.DEPARTED, airline="A", direction=D.DEPARTURE, gate=None):
    f = Flight(
        flight_number=number, airline=airline, direction=direction, origin="RGN", destination="BKK",
        scheduled_time=sched, estimated_time=sched + timedelta(minutes=delay) if delay else None,
        status=status, gate_id=gate.id if gate else None,
    )
    db.add(f)
    return f


def test_period_summary(db):
    # Current 7-day period: 3 completed (one 30 min late), 1 cancelled.
    _flight(db, "X1", _at(0, 8), airline="Fast")
    _flight(db, "X2", _at(1, 9), delay=30, airline="Slow")
    _flight(db, "X3", _at(2, 9), delay=10, airline="Slow")
    _flight(db, "X4", _at(3, 9), status=FS.CANCELLED)
    # Previous period: one completed, on time.
    _flight(db, "P1", _at(9, 9))
    db.add(Incident(title="i", category=IncidentCategory.SAFETY, priority=IncidentPriority.HIGH,
                    status=IncidentStatus.RESOLVED, created_at=_at(1, 10), resolved_at=_at(1, 13)))
    db.commit()

    s = period_summary(db, 7, today=TODAY)
    k = s["kpis"]
    assert (k["flights"], k["completed"], k["cancelled"]) == (4, 3, 1)
    assert k["on_time_pct"] == 66.7
    assert k["avg_delay_min"] == round((0 + 30 + 10) / 3, 1)
    assert k["avg_resolution_hours"] == 3.0
    assert s["previous"]["flights"] == 1 and s["previous"]["on_time_pct"] == 100.0
    assert len(s["daily"]) == 7 and s["daily"][-1]["date"] == TODAY.isoformat()
    assert s["delay_by_airline"][0]["airline"] == "Slow"
    assert {"category": "safety", "count": 1} in s["incidents_by_category"]
    assert s["delay_by_hour"][9]["flights"] == 2


def test_today_summary(db):
    gate = Gate(code="G1", terminal="T1")
    staff = Staff(employee_id="S1", full_name="S", role=StaffRole.SECURITY)
    db.add_all([gate, staff])
    db.flush()
    _flight(db, "D1", _at(0, 10), status=FS.SCHEDULED, gate=gate)                     # 09:00-10:00
    _flight(db, "A1", _at(0, 10, 30), status=FS.SCHEDULED, direction=D.ARRIVAL, gate=gate)  # 10:30-11:30
    _flight(db, "C1", _at(0, 12), status=FS.CANCELLED, gate=gate)                        # ignored
    db.add(Shift(staff_id=staff.id, start_time=_at(0, 6), end_time=_at(0, 14)))
    db.commit()

    t = today_summary(db, today=TODAY)
    assert t["movements_by_hour"][10] == {"hour": 10, "arrivals": 1, "departures": 1}
    g = t["gate_utilisation"][0]
    assert (g["flights"], g["occupied_minutes"]) == (2, 120)
    sec = t["staff_coverage"]["counts"][t["staff_coverage"]["roles"].index("security")]
    assert sec[5] == 0 and sec[6] == 1 and sec[13] == 1 and sec[14] == 0


def test_resolution_tracking(client, operator_headers):
    h = operator_headers
    inc = client.post("/api/incidents", json={"title": "Spill"}, headers=h).json()
    assert inc["resolved_at"] is None
    resolved = client.patch(f"/api/incidents/{inc['id']}", json={"status": "resolved"}, headers=h).json()
    assert resolved["resolved_at"] is not None
    reopened = client.patch(f"/api/incidents/{inc['id']}", json={"status": "open"}, headers=h).json()
    assert reopened["resolved_at"] is None


def test_analytics_endpoints(client, operator_headers):
    assert client.get("/api/analytics/summary?days=30", headers=operator_headers).json()["period"]["days"] == 30
    assert client.get("/api/analytics/summary?days=3", headers=operator_headers).status_code == 422
    assert len(client.get("/api/analytics/today", headers=operator_headers).json()["movements_by_hour"]) == 24
