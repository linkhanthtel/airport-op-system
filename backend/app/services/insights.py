"""Operational insights for the analytics tabs: flights and delays,
passengers, airside (runway, taxi, weather) and terminal (queues).

Each function returns ready-to-chart rows: points for scatter plots, bins for
distributions, and per-day or per-hour series for lines and bars.
"""

import math
from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from statistics import mean

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Flight, QueueSample, WeatherObservation
from app.models.enums import Checkpoint, FlightDirection as D, FlightStatus as FS
from app.services.airports import code_of
from app.services.analytics import COMPLETED, ON_TIME_MINUTES, delay_minutes

DOMESTIC = {"MDL", "NYT", "AKY", "HEH", "NYU", "MYT", "LSH", "TVY", "KAW", "KET"}
DELAY_BINS = [(0, 5, "0-4"), (5, 15, "5-14"), (15, 30, "15-29"), (30, 60, "30-59"), (60, 120, "60-119"), (120, None, "120+")]
WAIT_BINS = [(0, 5, "0-4"), (5, 10, "5-9"), (10, 15, "10-14"), (15, 20, "15-19"), (20, 30, "20-29"), (30, None, "30+")]
# Service targets shown as reference lines.
TARGETS = {"security_wait_min": 15, "check_in_wait_min": 20, "immigration_wait_min": 15, "runway_capacity_per_hour": 12}
MAX_POINTS = 1500
RUNWAY_HEADING = 30  # runway 03/21


def runway_in_use(obs: WeatherObservation | None) -> str:
    """Aircraft land and take off into the wind: 03 when the headwind component favours it, else 21."""
    if not obs or obs.wind_kt < 3:
        return "03"
    return "03" if math.cos(math.radians(obs.wind_dir_deg - RUNWAY_HEADING)) >= 0 else "21"


def _weather_dict(w: WeatherObservation) -> dict:
    return {
        "observed_at": w.observed_at.isoformat(timespec="minutes"), "wind_dir_deg": w.wind_dir_deg,
        "wind_kt": w.wind_kt, "gust_kt": w.gust_kt, "visibility_m": w.visibility_m, "ceiling_ft": w.ceiling_ft,
        "temperature_c": w.temperature_c, "qnh_hpa": w.qnh_hpa, "rain_mm": w.rain_mm, "condition": w.condition,
    }


def _window(days: int, today: date | None):
    today = today or date.today()
    end = datetime.combine(today + timedelta(days=1), time.min)
    return today, end - timedelta(days=days), end


def _avg(values, digits=1):
    values = [v for v in values if v is not None]
    return round(mean(values), digits) if values else None


def _pct(values, q):
    values = sorted(v for v in values if v is not None)
    if not values:
        return None
    k = (len(values) - 1) * q
    lo, hi = int(k), min(int(k) + 1, len(values) - 1)
    return round(values[lo] + (values[hi] - values[lo]) * (k - lo), 1)


def _bin(value, bins):
    for lo, hi, label in bins:
        if value >= lo and (hi is None or value < hi):
            return label
    return bins[-1][2]


def _thin(points: list, limit=MAX_POINTS) -> list:
    """Even stride so very long periods stay quick to draw; the summary numbers use every row."""
    if len(points) <= limit:
        return points
    step = len(points) / limit
    return [points[int(i * step)] for i in range(limit)]


def _flights(db, start, end):
    return list(db.scalars(select(Flight).where(Flight.scheduled_time >= start, Flight.scheduled_time < end)).unique())


def _days(start: datetime, end: datetime):
    d = start.date()
    while d < end.date():
        yield d
        d += timedelta(days=1)


def _is_domestic(f: Flight) -> bool:
    return code_of(f.origin if f.direction == D.ARRIVAL else f.destination) in DOMESTIC


# ------------------------------------------------------------------ flights
def flights_section(db: Session, days: int, today: date | None = None) -> dict:
    today, start, end = _window(days, today)
    flights = _flights(db, start, end)
    done = [f for f in flights if f.status in COMPLETED]
    delays = [delay_minutes(f) for f in done]

    histogram = {label: {"bin": label, "arrival": 0, "departure": 0} for *_, label in DELAY_BINS}
    for f, d in zip(done, delays):
        histogram[_bin(d, DELAY_BINS)][f.direction.value] += 1

    reasons = defaultdict(lambda: {"flights": 0, "minutes": 0.0})
    for f, d in zip(done, delays):
        if f.delay_reason and d > ON_TIME_MINUTES:
            reasons[f.delay_reason.value]["flights"] += 1
            reasons[f.delay_reason.value]["minutes"] += d

    weekday = defaultdict(list)
    for f, d in zip(done, delays):
        weekday[f.scheduled_time.weekday()].append(d)

    point = lambda f, d, x: {  # noqa: E731
        "x": x, "y": round(d), "series": f.direction.value, "flight": f.flight_number,
        "airline": f.airline, "date": f.scheduled_time.date().isoformat(),
    }
    return {
        "period": {"days": days, "start": start.date().isoformat(), "end": today.isoformat()},
        "kpis": {
            "completed": len(done),
            "avg_delay_min": _avg(delays),
            "p90_delay_min": _pct(delays, 0.9),
            "delayed_pct": round(100 * sum(d > ON_TIME_MINUTES for d in delays) / len(delays), 1) if delays else None,
            "delay_hours": round(sum(delays) / 60, 1),
        },
        "delay_histogram": list(histogram.values()),
        "delay_reasons": sorted(
            ({"reason": k, "flights": v["flights"], "minutes": round(v["minutes"])} for k, v in reasons.items()),
            key=lambda r: -r["minutes"],
        ),
        "delay_by_weekday": [
            {"weekday": i, "avg_delay_min": _avg(weekday[i]), "flights": len(weekday[i])} for i in range(7)
        ],
        # Scatter: when in the day a flight was scheduled, and how late it ran.
        "hour_vs_delay": _thin([
            point(f, d, round(f.scheduled_time.hour + f.scheduled_time.minute / 60, 2)) for f, d in zip(done, delays)
        ]),
        # Scatter: time on the ground before a departure, and how late it left.
        "turnaround_vs_delay": _thin([
            point(f, d, f.turnaround_minutes)
            for f, d in zip(done, delays) if f.direction == D.DEPARTURE and f.turnaround_minutes is not None
        ]),
    }


# ---------------------------------------------------------------- passengers
def passengers_section(db: Session, days: int, today: date | None = None) -> dict:
    today, start, end = _window(days, today)
    flown = [f for f in _flights(db, start, end) if f.status != FS.CANCELLED and f.passengers is not None]

    daily = {d: {"date": d.isoformat(), "arriving": 0, "departing": 0} for d in _days(start, end)}
    by_hour = [{"hour": h, "arriving": 0, "departing": 0} for h in range(24)]
    airlines = defaultdict(lambda: {"passengers": 0, "seats": 0, "flights": 0})
    types = defaultdict(lambda: {"flights": 0, "seats": 0, "passengers": 0})
    for f in flown:
        key = "arriving" if f.direction == D.ARRIVAL else "departing"
        daily[f.scheduled_time.date()][key] += f.passengers
        by_hour[f.scheduled_time.hour][key] += f.passengers
        a = airlines[f.airline]
        a["passengers"] += f.passengers
        a["seats"] += f.seats or 0
        a["flights"] += 1
        t = types[f.aircraft_type or "Unknown"]
        t["flights"] += 1
        t["seats"] += f.seats or 0
        t["passengers"] += f.passengers
    n_days = max(1, len(daily))
    for row in by_hour:  # average per day
        row["arriving"] = round(row["arriving"] / n_days)
        row["departing"] = round(row["departing"] / n_days)

    seats = sum(f.seats or 0 for f in flown)
    pax = sum(f.passengers for f in flown)
    return {
        "period": {"days": days, "start": start.date().isoformat(), "end": today.isoformat()},
        "kpis": {
            "passengers": pax,
            "per_day": round(pax / n_days),
            "load_factor_pct": round(100 * pax / seats, 1) if seats else None,
            "bags": sum(f.bags or 0 for f in flown),
            "bags_per_passenger": round(sum(f.bags or 0 for f in flown) / pax, 2) if pax else None,
        },
        "daily": list(daily.values()),
        "by_hour": by_hour,
        "load_by_airline": sorted(
            (
                {"airline": k, "load_factor_pct": round(100 * v["passengers"] / v["seats"], 1) if v["seats"] else None,
                 "passengers": v["passengers"], "flights": v["flights"]}
                for k, v in airlines.items()
            ),
            key=lambda r: -(r["load_factor_pct"] or 0),
        ),
        "aircraft_mix": sorted(({"type": k, **v} for k, v in types.items()), key=lambda r: -r["flights"]),
        # Scatter: passengers on a departure against checked bags.
        "passengers_vs_bags": _thin([
            {"x": f.passengers, "y": f.bags, "series": "domestic" if _is_domestic(f) else "international",
             "flight": f.flight_number, "airline": f.airline, "date": f.scheduled_time.date().isoformat()}
            for f in flown if f.direction == D.DEPARTURE and f.bags is not None
        ]),
    }


# ------------------------------------------------------------------- airside
def airside_section(db: Session, days: int, today: date | None = None) -> dict:
    today, start, end = _window(days, today)
    flights = [f for f in _flights(db, start, end) if f.status != FS.CANCELLED]
    flown = [f for f in flights if f.status in COMPLETED]
    weather = list(db.scalars(
        select(WeatherObservation).where(WeatherObservation.observed_at >= start, WeatherObservation.observed_at < end)
        .order_by(WeatherObservation.observed_at)
    ))

    runway = defaultdict(lambda: {"arrivals": 0, "departures": 0})
    for f in flown:
        if f.runway:
            runway[f.runway]["arrivals" if f.direction == D.ARRIVAL else "departures"] += 1

    # Movements per clock hour of each day.
    per_slot = Counter((f.effective_time.date(), f.effective_time.hour) for f in flights)
    n_days = max(1, (end - start).days)
    hourly = []
    for h in range(24):
        counts = [per_slot.get((d, h), 0) for d in _days(start, end)]
        taxi_out = [f.taxi_minutes for f in flown if f.direction == D.DEPARTURE and f.effective_time.hour == h]
        taxi_in = [f.taxi_minutes for f in flown if f.direction == D.ARRIVAL and f.effective_time.hour == h]
        hourly.append({
            "hour": h, "avg_movements": round(sum(counts) / n_days, 2), "peak_movements": max(counts, default=0),
            "taxi_out_min": _avg(taxi_out), "taxi_in_min": _avg(taxi_in),
        })

    # Scatter: how busy the hour was against how long departures taxied.
    taxi_slot = defaultdict(list)
    for f in flown:
        if f.direction == D.DEPARTURE and f.taxi_minutes is not None:
            taxi_slot[(f.effective_time.date(), f.effective_time.hour)].append(f.taxi_minutes)
    congestion = [
        {"x": per_slot[k], "y": round(mean(v), 1), "series": "departures", "date": k[0].isoformat(), "hour": k[1]}
        for k, v in taxi_slot.items()
    ]

    # Scatter: wind in the hour against the average delay of flights in it.
    obs_at = {(w.observed_at.date(), w.observed_at.hour): w for w in weather}
    slot_delay = defaultdict(list)
    for f in flown:
        slot_delay[(f.scheduled_time.date(), f.scheduled_time.hour)].append(delay_minutes(f))
    wind_delay = [
        {"x": max(w.wind_kt, w.gust_kt or 0), "y": round(mean(slot_delay[k]), 1),
         "series": "storm" if w.condition == "Thunderstorm" else "other",
         "date": k[0].isoformat(), "hour": k[1], "condition": w.condition}
        for k, w in obs_at.items() if slot_delay.get(k)
    ]

    last72 = [w for w in weather if w.observed_at >= (weather[-1].observed_at - timedelta(hours=71))] if weather else []
    latest = weather[-1] if weather else None
    return {
        "period": {"days": days, "start": start.date().isoformat(), "end": today.isoformat()},
        "targets": {"runway_capacity_per_hour": TARGETS["runway_capacity_per_hour"]},
        "kpis": {
            "movements": len(flights),
            "peak_hour_movements": max((r["peak_movements"] for r in hourly), default=0),
            "avg_taxi_out_min": _avg([f.taxi_minutes for f in flown if f.direction == D.DEPARTURE]),
            "avg_taxi_in_min": _avg([f.taxi_minutes for f in flown if f.direction == D.ARRIVAL]),
            "storm_hours": sum(w.condition == "Thunderstorm" for w in weather),
        },
        "runway_usage": [{"runway": k, **v} for k, v in sorted(runway.items())],
        "hourly": hourly,
        "congestion": _thin(congestion),
        "wind_vs_delay": _thin(wind_delay),
        "conditions": [{"condition": k, "hours": v} for k, v in Counter(w.condition for w in weather).most_common()],
        "weather_72h": [
            {"time": w.observed_at.isoformat(timespec="minutes"), "wind_kt": w.wind_kt, "gust_kt": w.gust_kt,
             "visibility_km": round(w.visibility_m / 1000, 1), "temperature_c": w.temperature_c, "condition": w.condition}
            for w in last72
        ],
        "latest": _weather_dict(latest) | {"runway_in_use": runway_in_use(latest)} if latest else None,
    }


# ------------------------------------------------------------------ terminal
def terminal_section(db: Session, days: int, today: date | None = None) -> dict:
    today, start, end = _window(days, today)
    samples = list(db.scalars(
        select(QueueSample).where(QueueSample.measured_at >= start, QueueSample.measured_at < end)
        .order_by(QueueSample.measured_at)
    ))
    by_cp = defaultdict(list)
    for s in samples:
        by_cp[s.checkpoint.value].append(s)

    # Average wait by half hour of the day, per checkpoint.
    slots = defaultdict(lambda: defaultdict(list))
    for s in samples:
        slots[s.measured_at.hour * 2 + s.measured_at.minute // 30][s.checkpoint.value].append(s.wait_minutes)
    by_time = [
        {"slot": i, "time": f"{i // 2:02d}:{30 * (i % 2):02d}", **{cp.value: _avg(slots[i].get(cp.value, [])) for cp in Checkpoint}}
        for i in range(48) if i in slots
    ]

    # Longest wait each day, per checkpoint.
    peaks = defaultdict(dict)
    for s in samples:
        d = s.measured_at.date().isoformat()
        peaks[d][s.checkpoint.value] = max(peaks[d].get(s.checkpoint.value, 0), s.wait_minutes)
    daily_peak = [{"date": d.isoformat(), **{cp.value: peaks.get(d.isoformat(), {}).get(cp.value) for cp in Checkpoint}} for d in _days(start, end)]

    # Scatter: passengers per hour through a checkpoint against the average wait in that hour.
    hours = defaultdict(lambda: {"throughput": 0, "waits": []})
    for s in samples:
        h = hours[(s.checkpoint.value, s.measured_at.date(), s.measured_at.hour)]
        h["throughput"] += s.throughput
        h["waits"].append(s.wait_minutes)
    load_vs_wait = [
        {"x": v["throughput"], "y": round(mean(v["waits"]), 1), "series": k[0], "date": k[1].isoformat(), "hour": k[2]}
        for k, v in hours.items()
    ]

    security = [s.wait_minutes for s in by_cp.get("security", [])]
    histogram = {label: {"bin": label, **{cp.value: 0 for cp in Checkpoint}} for *_, label in WAIT_BINS}
    for s in samples:
        histogram[_bin(s.wait_minutes, WAIT_BINS)][s.checkpoint.value] += 1
    target = TARGETS["security_wait_min"]
    return {
        "period": {"days": days, "start": start.date().isoformat(), "end": today.isoformat()},
        "targets": {cp.value: TARGETS[f"{cp.value}_wait_min"] for cp in Checkpoint},
        "kpis": {
            "avg_security_wait_min": _avg(security),
            "p90_security_wait_min": _pct(security, 0.9),
            "security_over_target_pct": round(100 * sum(w > target for w in security) / len(security), 1) if security else None,
            "passengers_screened": sum(s.throughput for s in by_cp.get("security", [])),
            "worst_wait_min": max((s.wait_minutes for s in samples), default=None),
        },
        "by_time": by_time,
        "daily_peak": daily_peak,
        "wait_histogram": list(histogram.values()),
        "load_vs_wait": _thin(sorted(load_vs_wait, key=lambda p: (p["date"], p["hour"]))),
    }


# ----------------------------------------------------------------------- now
def conditions_now(db: Session) -> dict:
    """Latest weather, runway in use and current checkpoint waits, for the dashboard."""
    w = db.scalar(select(WeatherObservation).order_by(WeatherObservation.observed_at.desc()).limit(1))
    queues = {}
    for cp in Checkpoint:
        q = db.scalar(select(QueueSample).where(QueueSample.checkpoint == cp).order_by(QueueSample.measured_at.desc()).limit(1))
        if q:
            queues[cp.value] = {"wait_minutes": q.wait_minutes, "measured_at": q.measured_at.isoformat(timespec="minutes"),
                                "target": TARGETS[f"{cp.value}_wait_min"]}
    return {
        "weather": _weather_dict(w) if w else None,
        "runway_in_use": runway_in_use(w) if w else None,
        "queues": queues,
    }
