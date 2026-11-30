"""Populate the database with demo data.  Run:  python -m scripts.seed  [--reset]"""

import sys
from datetime import datetime, timedelta

from sqlalchemy import delete, select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Flight, Gate, Incident, Shift, Staff, User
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

ADMIN_EMAIL = "admin@airport.local"
ADMIN_PASSWORD = "admin12345"


def reset(db):
    for model in (Incident, Shift, Flight, Staff, Gate, User):
        db.execute(delete(model))
    db.commit()


def seed(db):
    if db.scalar(select(User).where(User.email == ADMIN_EMAIL)):
        print("Already seeded (use --reset to start over).")
        return

    db.add_all([
        User(email=ADMIN_EMAIL, full_name="Ops Admin", role=UserRole.ADMIN,
             hashed_password=hash_password(ADMIN_PASSWORD)),
        User(email="operator@airport.local", full_name="Duty Operator", role=UserRole.OPERATOR,
             hashed_password=hash_password("operator12345")),
    ])

    gates = {}
    for code, terminal, gtype, status in [
        ("A1", "T1", GateType.GATE, GateStatus.AVAILABLE),
        ("A2", "T1", GateType.GATE, GateStatus.AVAILABLE),
        ("A3", "T1", GateType.GATE, GateStatus.AVAILABLE),
        ("A4", "T1", GateType.GATE, GateStatus.MAINTENANCE),
        ("B1", "T2", GateType.GATE, GateStatus.AVAILABLE),
        ("B2", "T2", GateType.GATE, GateStatus.AVAILABLE),
        ("B3", "T2", GateType.GATE, GateStatus.AVAILABLE),
        ("R1", "Apron", GateType.STAND, GateStatus.AVAILABLE),
        ("R2", "Apron", GateType.STAND, GateStatus.CLOSED),
    ]:
        gates[code] = Gate(code=code, terminal=terminal, gate_type=gtype, status=status)
    db.add_all(gates.values())
    db.flush()

    now = datetime.now().replace(second=0, microsecond=0)
    h = lambda hours, mins=0: now + timedelta(hours=hours, minutes=mins)  # noqa: E731

    home = "Yangon (RGN)"
    flight_rows = [
        ("8M231", "Myanmar Airways Intl", D.DEPARTURE, home, "Bangkok (BKK)", h(-3), None, FS.DEPARTED, "A1"),
        ("TG305", "Thai Airways", D.ARRIVAL, "Bangkok (BKK)", home, h(-2), None, FS.ARRIVED, "B1"),
        ("SQ998", "Singapore Airlines", D.ARRIVAL, "Singapore (SIN)", home, h(-0, -20), None, FS.ARRIVED, "B2"),
        ("UB001", "Myanmar National", D.DEPARTURE, home, "Mandalay (MDL)", h(0, 25), None, FS.BOARDING, "A2"),
        ("FD252", "Thai AirAsia", D.DEPARTURE, home, "Bangkok (DMK)", h(1), h(1, 45), FS.DELAYED, "A3"),
        ("MH741", "Malaysia Airlines", D.ARRIVAL, "Kuala Lumpur (KUL)", home, h(1, 30), None, FS.SCHEDULED, "B1"),
        ("8M335", "Myanmar Airways Intl", D.DEPARTURE, home, "Singapore (SIN)", h(2, 30), None, FS.SCHEDULED, "A1"),
        ("CZ3055", "China Southern", D.ARRIVAL, "Guangzhou (CAN)", home, h(3), None, FS.SCHEDULED, "B3"),
        ("KN211", "Air KBZ", D.DEPARTURE, home, "Nay Pyi Taw (NYT)", h(4), None, FS.SCHEDULED, "R1"),
        ("VJ941", "VietJet", D.ARRIVAL, "Hanoi (HAN)", home, h(5), None, FS.CANCELLED, None),
        ("TG306", "Thai Airways", D.DEPARTURE, home, "Bangkok (BKK)", h(6), None, FS.SCHEDULED, "B1"),
    ]
    flights = {}
    for num, airline, direction, origin, dest, sched, est, status, gate in flight_rows:
        flights[num] = Flight(
            flight_number=num, airline=airline, direction=direction, origin=origin,
            destination=dest, scheduled_time=sched, estimated_time=est, status=status,
            gate_id=gates[gate].id if gate else None,
        )
    db.add_all(flights.values())

    staff = {}
    for emp, name, role, phone in [
        ("E1001", "Aung Kyaw", R.GROUND_CREW, "+95 9 400 1001"),
        ("E1002", "Su Su Hlaing", R.CHECK_IN, "+95 9 400 1002"),
        ("E1003", "Min Thu", R.SECURITY, "+95 9 400 1003"),
        ("E1004", "Hnin Wai", R.OPERATIONS, "+95 9 400 1004"),
        ("E1005", "Zaw Lin", R.MAINTENANCE, "+95 9 400 1005"),
        ("E1006", "Thida Win", R.GROUND_CREW, "+95 9 400 1006"),
    ]:
        staff[emp] = Staff(employee_id=emp, full_name=name, role=role, phone=phone)
    db.add_all(staff.values())
    db.flush()

    db.add_all([
        Shift(staff_id=staff["E1001"].id, start_time=h(-4), end_time=h(4), flight_id=flights["UB001"].id),
        Shift(staff_id=staff["E1002"].id, start_time=h(-2), end_time=h(6)),
        Shift(staff_id=staff["E1003"].id, start_time=h(-1), end_time=h(7)),
        Shift(staff_id=staff["E1004"].id, start_time=h(-6), end_time=h(2)),
        Shift(staff_id=staff["E1005"].id, start_time=h(2), end_time=h(10), notes="Gate A4 repairs"),
        Shift(staff_id=staff["E1006"].id, start_time=h(3), end_time=h(11), flight_id=flights["TG306"].id),
    ])

    db.add_all([
        Incident(title="Jet bridge hydraulic fault at A4", category=IC.MAINTENANCE, priority=IP.HIGH,
                 status=IS.IN_PROGRESS, gate_id=gates["A4"].id, assigned_staff_id=staff["E1005"].id,
                 description="Bridge will not extend. Gate closed for maintenance."),
        Incident(title="FD252 delayed - late inbound aircraft", category=IC.DELAY, priority=IP.MEDIUM,
                 flight_id=flights["FD252"].id, assigned_staff_id=staff["E1004"].id),
        Incident(title="Unattended bag at check-in row C", category=IC.SECURITY, priority=IP.CRITICAL,
                 assigned_staff_id=staff["E1003"].id),
        Incident(title="Baggage belt 2 running slow", category=IC.BAGGAGE, priority=IP.LOW,
                 status=IS.RESOLVED),
    ])
    db.commit()
    print(f"Seeded. Login: {ADMIN_EMAIL} / {ADMIN_PASSWORD}")


if __name__ == "__main__":
    with SessionLocal() as session:
        if "--reset" in sys.argv:
            reset(session)
        seed(session)
