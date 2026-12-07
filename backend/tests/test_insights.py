from datetime import date, datetime, timedelta

from app.models import Flight, QueueSample, WeatherObservation
from app.models.enums import Checkpoint, DelayReason, FlightDirection as D, FlightStatus as FS
from app.services import insights

TODAY = date(2030, 1, 10)


def _at(days_ago, hh, mm=0):
    return datetime.combine(TODAY - timedelta(days=days_ago), datetime.min.time()) + timedelta(hours=hh, minutes=mm)


def _flight(db, number, when, delay=0, direction=D.DEPARTURE, other="Bangkok (BKK)", **ops):
    status = FS.DEPARTED if direction == D.DEPARTURE else FS.ARRIVED
    db.add(Flight(
        flight_number=number, airline=ops.pop("airline", "Air"), direction=direction,
        origin=other if direction == D.ARRIVAL else "Yangon (RGN)",
        destination="Yangon (RGN)" if direction == D.ARRIVAL else other,
        scheduled_time=when, estimated_time=when + timedelta(minutes=delay) if delay else None,
        status=ops.pop("status", status), **ops,
    ))


def test_flights_section(db):
    _flight(db, "A1", _at(0, 8), delay=40, turnaround_minutes=35, delay_reason=DelayReason.HANDLING)
    _flight(db, "A2", _at(1, 17), delay=3, turnaround_minutes=90)
    _flight(db, "A3", _at(1, 18), delay=130, direction=D.ARRIVAL, delay_reason=DelayReason.WEATHER)
    db.commit()
    s = insights.flights_section(db, 7, today=TODAY)
    assert s["kpis"]["completed"] == 3 and s["kpis"]["delayed_pct"] == 66.7
    bins = {b["bin"]: b for b in s["delay_histogram"]}
    assert bins["30-59"]["departure"] == 1 and bins["120+"]["arrival"] == 1 and bins["0-4"]["departure"] == 1
    assert [r["reason"] for r in s["delay_reasons"]] == ["weather", "handling"]
    assert {(p["x"], p["y"]) for p in s["turnaround_vs_delay"]} == {(35, 40), (90, 3)}
    assert len(s["hour_vs_delay"]) == 3 and len(s["delay_by_weekday"]) == 7


def test_passengers_section(db):
    _flight(db, "P1", _at(0, 9), passengers=150, seats=200, bags=120)
    _flight(db, "P2", _at(0, 9), direction=D.ARRIVAL, other="Mandalay (MDL)", passengers=50, seats=70, bags=20)
    _flight(db, "P3", _at(0, 10), passengers=100, seats=100, status=FS.CANCELLED)
    db.commit()
    s = insights.passengers_section(db, 7, today=TODAY)
    assert s["kpis"]["passengers"] == 200
    assert s["kpis"]["load_factor_pct"] == round(100 * 200 / 270, 1)
    assert s["daily"][-1] == {"date": TODAY.isoformat(), "arriving": 50, "departing": 150}
    assert s["passengers_vs_bags"] == [{"x": 150, "y": 120, "series": "international", "flight": "P1", "airline": "Air", "date": TODAY.isoformat()}]


def test_airside_and_runway(db):
    db.add(WeatherObservation(observed_at=_at(0, 9), wind_dir_deg=220, wind_kt=25, gust_kt=38, visibility_m=2000,
                              temperature_c=27, qnh_hpa=1008, condition="Thunderstorm"))
    _flight(db, "W1", _at(0, 9), delay=60, runway="21", taxi_minutes=20)
    db.commit()
    s = insights.airside_section(db, 7, today=TODAY)
    assert s["runway_usage"] == [{"runway": "21", "arrivals": 0, "departures": 1}]
    assert s["wind_vs_delay"][0]["x"] == 38 and s["wind_vs_delay"][0]["series"] == "storm"
    assert s["latest"]["runway_in_use"] == "21" and s["kpis"]["storm_hours"] == 1
    assert insights.runway_in_use(WeatherObservation(wind_dir_deg=40, wind_kt=10)) == "03"


def test_terminal_section(db):
    for i, wait in enumerate([5, 25]):
        db.add(QueueSample(measured_at=_at(0, 7, 15 * i), checkpoint=Checkpoint.SECURITY, wait_minutes=wait, throughput=60))
    db.commit()
    s = insights.terminal_section(db, 7, today=TODAY)
    assert s["kpis"]["avg_security_wait_min"] == 15 and s["kpis"]["security_over_target_pct"] == 50.0
    assert s["load_vs_wait"] == [{"x": 120, "y": 15.0, "series": "security", "date": TODAY.isoformat(), "hour": 7}]
    assert s["targets"]["security"] == 15


def test_insight_and_observation_endpoints(client, operator_headers):
    for section in ("flights", "passengers", "airside", "terminal"):
        assert client.get(f"/api/insights/{section}?days=7", headers=operator_headers).status_code == 200
    assert client.get("/api/insights/nonsense", headers=operator_headers).status_code == 422
    r = client.post("/api/weather", headers=operator_headers, json={
        "observed_at": datetime.now().isoformat(), "wind_dir_deg": 30, "wind_kt": 8, "visibility_m": 9999,
        "temperature_c": 30, "qnh_hpa": 1011, "condition": "Clear"})
    assert r.status_code == 201
    r = client.post("/api/queues", headers=operator_headers, json={
        "measured_at": datetime.now().isoformat(), "checkpoint": "security", "wait_minutes": 12, "throughput": 50})
    assert r.status_code == 201
    now = client.get("/api/insights/now", headers=operator_headers).json()
    assert now["runway_in_use"] == "03" and now["queues"]["security"]["wait_minutes"] == 12
    assert len(client.get("/api/weather", headers=operator_headers).json()) == 1
