"""Populate the database with demo data.

    python -m scripts.seed            # seed an empty database
    python -m scripts.seed --reset    # wipe everything and seed again

Creates users, gates, staff, a daily flight schedule for the last 30 days plus
today (with realistic delays and cancellations), today's shifts, incident
history, and operational data: hourly weather, aircraft and passenger loads,
runway and taxi times, delay causes and checkpoint queues (scripts/seed_ops.py). Randomness is seeded, so every run produces the same history.
"""

import random
import sys
from datetime import date, datetime, time, timedelta

from sqlalchemy import delete, select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Flight, Gate, Incident, Notification, QueueSample, Shift, Staff, User, WeatherObservation
from app.models.enums import (
    FlightDirection as D,
    FlightStatus as FS,
    GateStatus,
    GateType,
    IncidentCategory as IC,
    IncidentPriority as IP,
    IncidentStatus as IS,
    StaffRole as R,
    UserRole,
)
from app.services.scheduling import gate_window
from scripts.seed_ops import delay_for, fill_ops, queue_day, weather_day

ADMIN_EMAIL = "admin@airport.local"
ADMIN_PASSWORD = "admin12345"
HISTORY_DAYS = 30
HOME = "Yangon (RGN)"

GATES = [
    ("A1", "T1", GateType.GATE, GateStatus.AVAILABLE),
    ("A2", "T1", GateType.GATE, GateStatus.AVAILABLE),
    ("A3", "T1", GateType.GATE, GateStatus.AVAILABLE),
    ("A4", "T1", GateType.GATE, GateStatus.MAINTENANCE),
    ("B1", "T2", GateType.GATE, GateStatus.AVAILABLE),
    ("B2", "T2", GateType.GATE, GateStatus.AVAILABLE),
    ("B3", "T2", GateType.GATE, GateStatus.AVAILABLE),
    ("R1", "Apron", GateType.STAND, GateStatus.AVAILABLE),
    ("R2", "Apron", GateType.STAND, GateStatus.CLOSED),
]

# Daily schedule: (flight, airline, direction, other airport, HH:MM)
SCHEDULE = [
    ("UB101", "Myanmar National", D.DEPARTURE, "Mandalay (MDL)", "06:15"),
    ("8M231", "Myanmar Airways Intl", D.DEPARTURE, "Bangkok (BKK)", "07:10"),
    ("KN201", "Air KBZ", D.DEPARTURE, "Nay Pyi Taw (NYT)", "07:40"),
    ("UB102", "Myanmar National", D.ARRIVAL, "Mandalay (MDL)", "09:05"),
    ("TG305", "Thai Airways", D.ARRIVAL, "Bangkok (BKK)", "09:30"),
    ("SQ998", "Singapore Airlines", D.ARRIVAL, "Singapore (SIN)", "10:20"),
    ("TG306", "Thai Airways", D.DEPARTURE, "Bangkok (BKK)", "10:45"),
    ("KN202", "Air KBZ", D.ARRIVAL, "Nay Pyi Taw (NYT)", "11:15"),
    ("SQ997", "Singapore Airlines", D.DEPARTURE, "Singapore (SIN)", "11:40"),
    ("MH741", "Malaysia Airlines", D.ARRIVAL, "Kuala Lumpur (KUL)", "12:35"),
    ("8M232", "Myanmar Airways Intl", D.ARRIVAL, "Bangkok (BKK)", "13:40"),
    ("MH740", "Malaysia Airlines", D.DEPARTURE, "Kuala Lumpur (KUL)", "13:50"),
    ("FD252", "Thai AirAsia", D.DEPARTURE, "Bangkok (DMK)", "14:30"),
    ("UB103", "Myanmar National", D.DEPARTURE, "Sittwe (AKY)", "15:05"),
    ("CZ3055", "China Southern", D.ARRIVAL, "Guangzhou (CAN)", "16:10"),
    ("8M335", "Myanmar Airways Intl", D.DEPARTURE, "Singapore (SIN)", "16:45"),
    ("CZ3056", "China Southern", D.DEPARTURE, "Guangzhou (CAN)", "17:30"),
    ("FD251", "Thai AirAsia", D.ARRIVAL, "Bangkok (DMK)", "18:20"),
    ("UB104", "Myanmar National", D.ARRIVAL, "Sittwe (AKY)", "19:00"),
    ("VJ941", "VietJet", D.ARRIVAL, "Hanoi (HAN)", "20:15"),
    ("VJ942", "VietJet", D.DEPARTURE, "Hanoi (HAN)", "21:20"),
    ("8M336", "Myanmar Airways Intl", D.ARRIVAL, "Singapore (SIN)", "22:30"),
]

# Chance a flight runs late, per airline (shapes the "delay by airline" chart).
LATENESS = {
    "Thai AirAsia": 0.38, "VietJet": 0.33, "China Southern": 0.27, "Myanmar National": 0.24,
    "Air KBZ": 0.2, "Myanmar Airways Intl": 0.16, "Malaysia Airlines": 0.13,
    "Thai Airways": 0.1, "Singapore Airlines": 0.07,
}

STAFF = [
    ("E1001", "Aung Kyaw", R.GROUND_CREW), ("E1002", "Su Su Hlaing", R.CHECK_IN),
    ("E1003", "Min Thu", R.SECURITY), ("E1004", "Hnin Wai", R.OPERATIONS),
    ("E1005", "Zaw Lin", R.MAINTENANCE), ("E1006", "Thida Win", R.GROUND_CREW),
    ("E1007", "Kyaw Zin", R.GROUND_CREW), ("E1008", "May Thu", R.CHECK_IN),
    ("E1009", "Htet Aung", R.SECURITY), ("E1010", "Nandar Oo", R.SECURITY),
    ("E1011", "Ye Lin", R.OPERATIONS), ("E1012", "Phyo Wai", R.MAINTENANCE),
    ("E1013", "Ei Mon", R.CHECK_IN), ("E1014", "Soe Moe", R.GROUND_CREW),
]
# (employee, start hour, length in hours) for today
ROSTER = [
    ("E1001", 5, 8), ("E1007", 5, 8), ("E1002", 5, 8), ("E1003", 5, 8), ("E1004", 6, 9),
    ("E1006", 13, 8), ("E1014", 13, 9), ("E1008", 12, 9), ("E1009", 13, 8), ("E1011", 14, 9),
    ("E1005", 8, 8), ("E1012", 16, 8), ("E1010", 21, 8), ("E1013", 18, 6),
]

INCIDENT_TEMPLATES = [
    ("Baggage belt {n} stopped", IC.BAGGAGE, (IP.MEDIUM, IP.LOW)),
    ("Jet bridge fault at gate {g}", IC.MAINTENANCE, (IP.HIGH, IP.MEDIUM)),
    ("Unattended item in terminal {t}", IC.SECURITY, (IP.CRITICAL, IP.HIGH)),
    ("Late inbound aircraft for {f}", IC.DELAY, (IP.MEDIUM, IP.LOW)),
    ("Fuel truck delayed for {f}", IC.DELAY, (IP.MEDIUM,)),
    ("Passenger medical assistance at gate {g}", IC.SAFETY, (IP.HIGH, IP.MEDIUM)),
    ("Spill near check-in row {n}", IC.SAFETY, (IP.LOW, IP.MEDIUM)),
    ("Lost property report", IC.OTHER, (IP.LOW,)),
    ("Air conditioning failure in terminal {t}", IC.MAINTENANCE, (IP.MEDIUM, IP.HIGH)),
]


def reset(db):
    for model in (Notification, Incident, Shift, QueueSample, WeatherObservation, Flight, Staff, Gate, User):
        db.execute(delete(model))
    db.commit()


class GateAllocator:
    """Assign the first free available gate, respecting gate occupancy windows."""

    def __init__(self, gates):
        self.gates = [g for g in gates if g.status == GateStatus.AVAILABLE]
        self.busy = {g.id: [] for g in self.gates}

    def assign(self, when, direction, rng):
        a, b = gate_window(when, direction)
        for g in rng.sample(self.gates, len(self.gates)):
            if all(b <= x or a >= y for x, y in self.busy[g.id]):
                self.busy[g.id].append((a, b))
                return g.id
        return None


def _delay(rng, airline):
    if rng.random() < LATENESS[airline]:
        return rng.choice([20, 25, 30, 40, 45, 55, 70, 90, 120, 150])
    return rng.choice([0, 0, 0, 0, 5, 5, 10, 12])


def build_day(day: date, now: datetime, gates, rng, weather=None) -> list[Flight]:
    allocator = GateAllocator(gates)
    weather = {w.observed_at.hour: w for w in (weather or [])}
    per_hour = {}
    for _, _, _, _, hhmm in SCHEDULE:
        per_hour[int(hhmm[:2])] = per_hour.get(int(hhmm[:2]), 0) + 1
    flights = []
    for number, airline, direction, other, hhmm in SCHEDULE:
        sched = datetime.combine(day, time.fromisoformat(hhmm))
        obs = weather.get(sched.hour)
        turnaround = rng.choice([35, 40, 45, 50, 55, 60, 70, 80, 90, 105]) if direction == D.DEPARTURE else None
        delay, reason = delay_for(rng, _delay(rng, airline), sched.hour, LATENESS[airline], obs, turnaround)
        actual = sched + timedelta(minutes=delay)
        cancelled = rng.random() < 0.025
        estimated = actual if delay else None

        if cancelled:
            status = FS.CANCELLED
        elif actual <= now - timedelta(minutes=10):
            status = FS.DEPARTED if direction == D.DEPARTURE else FS.ARRIVED
        elif direction == D.DEPARTURE and actual - timedelta(minutes=40) <= now:
            status = FS.BOARDING
        elif delay > 15:
            status = FS.DELAYED
        else:
            status = FS.SCHEDULED
            estimated = None  # not yet known for future on-time flights

        flight = Flight(
            flight_number=number, airline=airline, direction=direction,
            origin=other if direction == D.ARRIVAL else HOME,
            destination=HOME if direction == D.ARRIVAL else other,
            scheduled_time=sched, estimated_time=estimated, status=status,
            gate_id=None if cancelled else allocator.assign(estimated or sched, direction, rng),
            delay_reason=reason if status in (FS.DEPARTED, FS.ARRIVED, FS.DELAYED) else None,
            created_at=sched - timedelta(days=7), updated_at=min(actual, now),
        )
        movements = per_hour.get(sched.hour, 0) + per_hour.get((sched.hour + 1) % 24, 0)
        fill_ops(flight, rng, obs, movements, turnaround)
        if status not in (FS.DEPARTED, FS.ARRIVED):
            flight.taxi_minutes = None  # not flown yet
        flights.append(flight)
    return flights


def history_incidents(day: date, flights, gates, staff, rng) -> list[Incident]:
    out = []
    for _ in range(rng.choice([0, 1, 1, 2, 2, 3])):
        title, category, priorities = rng.choice(INCIDENT_TEMPLATES)
        f = rng.choice(flights)
        g = rng.choice(gates)
        created = datetime.combine(day, time(rng.randint(6, 21), rng.choice([0, 10, 25, 40, 55])))
        priority = rng.choice(priorities)
        hours = {IP.CRITICAL: (0.3, 1.5), IP.HIGH: (0.5, 4), IP.MEDIUM: (1, 8), IP.LOW: (2, 20)}[priority]
        resolved = created + timedelta(hours=rng.uniform(*hours))
        out.append(Incident(
            title=title.format(n=rng.randint(1, 6), g=g.code, t=g.terminal, f=f.flight_number),
            category=category, priority=priority, status=IS.RESOLVED,
            flight_id=f.id if category == IC.DELAY else None,
            gate_id=g.id if "{g}" in title else None,
            assigned_staff_id=rng.choice(staff).id,
            created_at=created, updated_at=resolved, resolved_at=resolved,
        ))
    return out


def seed(db):
    if db.scalar(select(User).where(User.email == ADMIN_EMAIL)):
        print("Already seeded (use --reset to start over).")
        return

    rng = random.Random(2026)
    now = datetime.now().replace(second=0, microsecond=0)
    today = now.date()

    db.add_all([
        User(email=ADMIN_EMAIL, full_name="Ops Admin", role=UserRole.ADMIN,
             hashed_password=hash_password(ADMIN_PASSWORD)),
        User(email="operator@airport.local", full_name="Duty Operator", role=UserRole.OPERATOR,
             hashed_password=hash_password("operator12345")),
    ])

    gates = [Gate(code=c, terminal=t, gate_type=gt, status=s) for c, t, gt, s in GATES]
    db.add_all(gates)
    staff = {e: Staff(employee_id=e, full_name=n, role=r, phone=f"+95 9 400 {e[1:]}") for e, n, r in STAFF}
    db.add_all(staff.values())
    db.flush()
    gate_by_code = {g.code: g for g in gates}
    staff_list = list(staff.values())

    # Flights and incident history, oldest day first.
    todays: list[Flight] = []
    for offset in range(HISTORY_DAYS, -1, -1):
        day = today - timedelta(days=offset)
        weather = weather_day(day, now, rng)
        flights = build_day(day, now, gates, rng, weather)
        db.add_all(weather)
        db.add_all(flights)
        db.add_all(queue_day(day, flights, now, rng))
        db.flush()
        if offset == 0:
            todays = flights
        else:
            db.add_all(history_incidents(day, flights, gates, staff_list, rng))

    # Today's roster.
    for emp, start_hour, hours in ROSTER:
        start = datetime.combine(today, time(start_hour))
        db.add(Shift(staff_id=staff[emp].id, start_time=start, end_time=start + timedelta(hours=hours)))

    # Today's open incidents.
    delayed = next((f for f in todays if f.status == FS.DELAYED), todays[0])
    db.add_all([
        Incident(title="Jet bridge hydraulic fault at A4", category=IC.MAINTENANCE, priority=IP.HIGH,
                 status=IS.IN_PROGRESS, gate_id=gate_by_code["A4"].id, assigned_staff_id=staff["E1005"].id,
                 description="Bridge will not extend. Gate closed for maintenance.",
                 created_at=now - timedelta(hours=3)),
        Incident(title=f"{delayed.flight_number} delayed: late inbound aircraft", category=IC.DELAY,
                 priority=IP.MEDIUM, flight_id=delayed.id, assigned_staff_id=staff["E1004"].id,
                 created_at=now - timedelta(minutes=50)),
        Incident(title="Unattended bag at check-in row C", category=IC.SECURITY, priority=IP.CRITICAL,
                 assigned_staff_id=staff["E1003"].id, created_at=now - timedelta(minutes=20)),
        Incident(title="Baggage belt 2 running slow", category=IC.BAGGAGE, priority=IP.LOW,
                 status=IS.RESOLVED, created_at=now - timedelta(hours=5),
                 resolved_at=now - timedelta(hours=2)),
    ])
    db.commit()
    total = db.query(Flight).count()
    print(f"Seeded {total} flights over {HISTORY_DAYS + 1} days. Login: {ADMIN_EMAIL} / {ADMIN_PASSWORD}")


if __name__ == "__main__":
    with SessionLocal() as session:
        if "--reset" in sys.argv:
            reset(session)
        seed(session)
