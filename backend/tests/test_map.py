from datetime import date, datetime, timedelta

from app.models import Flight
from app.models.enums import FlightDirection as D, FlightStatus as FS
from app.services import network
from app.services.airports import block_minutes, code_of, lookup

TODAY = date(2030, 1, 10)
NOON = datetime(2030, 1, 10, 12, 0)


def _f(db, number, direction, other, when, status=FS.SCHEDULED, airline="Air", delay=0):
    home = "Yangon (RGN)"
    db.add(Flight(
        flight_number=number, airline=airline, direction=direction,
        origin=other if direction == D.ARRIVAL else home,
        destination=home if direction == D.ARRIVAL else other,
        scheduled_time=when, estimated_time=when + timedelta(minutes=delay) if delay else None, status=status,
    ))


def test_airport_lookup():
    assert code_of("Bangkok (BKK)") == "BKK"
    assert code_of("sin") == "SIN"
    assert code_of("Mandalay") == "MDL"
    assert code_of("Bangkok") is None  # two airports, ambiguous
    assert code_of("Atlantis (ZZZ)") == "ZZZ" and lookup("Atlantis (ZZZ)") is None
    # Yangon to Bangkok is about 580 km: roughly 70 minutes gate to gate.
    assert 60 <= block_minutes(lookup("RGN"), lookup("BKK")) <= 80


def test_network(db):
    _f(db, "A1", D.DEPARTURE, "Bangkok (BKK)", NOON - timedelta(days=1), FS.DEPARTED, airline="Thai")
    _f(db, "A2", D.ARRIVAL, "Bangkok (BKK)", NOON - timedelta(days=2), FS.ARRIVED, airline="Thai", delay=30)
    _f(db, "A3", D.DEPARTURE, "Singapore (SIN)", NOON - timedelta(days=1), FS.CANCELLED, airline="SQ")
    _f(db, "A4", D.DEPARTURE, "Atlantis (ZZZ)", NOON, airline="Myth")
    _f(db, "OLD", D.DEPARTURE, "Hanoi (HAN)", NOON - timedelta(days=30), FS.DEPARTED)
    db.commit()

    n = network.network(db, 7, today=TODAY)
    assert n["home"] == "RGN"
    assert {a["iata"] for a in n["airports"]} == {"RGN", "BKK", "SIN"}
    bkk = next(r for r in n["routes"] if r["airport"] == "BKK")
    assert (bkk["flights"], bkk["departures"], bkk["arrivals"]) == (2, 1, 1)
    sin = next(r for r in n["routes"] if r["airport"] == "SIN")
    assert sin["flights"] == 0  # cancelled flights are not counted as flown
    thai = next(a for a in n["airlines"] if a["airline"] == "Thai")
    assert thai["on_time_pct"] == 50.0 and thai["routes"] == ["BKK"]
    assert n["unplaced"] == [{"airport": "Atlantis (ZZZ)", "flights": 1}]


def test_flight_paths(db):
    _f(db, "D1", D.DEPARTURE, "Bangkok (BKK)", NOON - timedelta(minutes=30), FS.DEPARTED)
    _f(db, "R1", D.ARRIVAL, "Singapore (SIN)", NOON + timedelta(hours=1))
    _f(db, "C1", D.DEPARTURE, "Hanoi (HAN)", NOON, FS.CANCELLED)
    db.commit()

    p = network.flight_paths(db, now=NOON)
    assert p["home"] == "RGN" and p["now"] == "2030-01-10T12:00:00"
    by = {f["flight_number"]: f for f in p["flights"]}
    assert set(by) == {"D1", "R1"}
    d1 = by["D1"]
    assert d1["from"] == "RGN" and d1["to"] == "BKK" and d1["takeoff"] == "2030-01-10T11:30:00"
    r1 = by["R1"]
    assert r1["landing"] == "2030-01-10T13:00:00"
    assert datetime.fromisoformat(r1["landing"]) - datetime.fromisoformat(r1["takeoff"]) == timedelta(minutes=r1["minutes"])


def test_map_endpoints(client, admin_headers):
    assert client.get("/api/map/network?days=14", headers=admin_headers).status_code == 200
    assert client.get("/api/map/network?days=0", headers=admin_headers).status_code == 422
    r = client.get("/api/map/flights", headers=admin_headers)
    assert r.status_code == 200 and set(r.json()) == {"now", "home", "airports", "flights"}
