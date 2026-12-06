"""Data for the route map: the airline network over a period, and today's
flight paths with take-off and landing times so the client can place each
aircraft at any moment (live, or replaying the day)."""

from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Flight
from app.models.enums import FlightDirection, FlightStatus
from app.services.airports import as_dict, block_minutes, code_of, distance_km, lookup
from app.services.analytics import COMPLETED, ON_TIME_MINUTES, delay_minutes


def _flights(db: Session, start: datetime, end: datetime) -> list[Flight]:
    stmt = select(Flight).where(Flight.scheduled_time >= start, Flight.scheduled_time < end)
    return list(db.scalars(stmt).unique())


def home_code(flights: list[Flight]) -> str | None:
    """The airport on most flights (one end of every flight is ours)."""
    counts = Counter()
    for f in flights:
        counts.update({c for c in (code_of(f.origin), code_of(f.destination)) if c})
    return counts.most_common(1)[0][0] if counts else None


def _other_end(f: Flight, home: str | None) -> str | None:
    o, d = code_of(f.origin), code_of(f.destination)
    return d if o == home else o


def network(db: Session, days: int, today: date | None = None) -> dict:
    today = today or date.today()
    end = datetime.combine(today + timedelta(days=1), time.min)
    start = end - timedelta(days=days)
    flights = _flights(db, start, end)
    home = home_code(flights)
    home_ap = lookup(home)

    routes: dict[str, dict] = {}
    airlines: dict[str, dict] = defaultdict(lambda: {"flights": 0, "completed": 0, "on_time": 0, "delays": [], "routes": set(), "cancelled": 0})
    unplaced: Counter = Counter()

    for f in flights:
        other = _other_end(f, home)
        ap = lookup(other) if other else None
        a = airlines[f.airline]
        a["flights"] += 1
        if f.status == FlightStatus.CANCELLED:
            a["cancelled"] += 1
        if f.status in COMPLETED:
            d = delay_minutes(f)
            a["completed"] += 1
            a["delays"].append(d)
            a["on_time"] += d <= ON_TIME_MINUTES
        if not ap:
            unplaced[f.destination if f.direction == FlightDirection.DEPARTURE else f.origin] += 1
            continue
        a["routes"].add(ap.iata)
        r = routes.setdefault(ap.iata, {"airport": ap.iata, "flights": 0, "departures": 0, "arrivals": 0, "airlines": Counter()})
        if f.status != FlightStatus.CANCELLED:
            r["flights"] += 1
            r["departures" if f.direction == FlightDirection.DEPARTURE else "arrivals"] += 1
        r["airlines"][f.airline] += 1

    airport_codes = {home, *routes} - {None}
    return {
        "period": {"days": days, "start": start.date().isoformat(), "end": today.isoformat()},
        "home": home,
        "airports": [as_dict(lookup(c)) for c in sorted(airport_codes) if lookup(c)],
        "routes": sorted(
            (
                {
                    **{k: v for k, v in r.items() if k != "airlines"},
                    "distance_km": round(distance_km(home_ap, lookup(code))) if home_ap else None,
                    "airlines": [{"airline": n, "flights": c} for n, c in r["airlines"].most_common()],
                }
                for code, r in routes.items()
            ),
            key=lambda r: -r["flights"],
        ),
        "airlines": sorted(
            (
                {
                    "airline": name,
                    "flights": a["flights"],
                    "cancelled": a["cancelled"],
                    "on_time_pct": round(100 * a["on_time"] / a["completed"], 1) if a["completed"] else None,
                    "avg_delay_min": round(sum(a["delays"]) / len(a["delays"]), 1) if a["delays"] else None,
                    "routes": sorted(a["routes"]),
                }
                for name, a in airlines.items()
            ),
            key=lambda a: -a["flights"],
        ),
        "unplaced": [{"airport": n, "flights": c} for n, c in unplaced.most_common()],
    }


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def flight_paths(db: Session, now: datetime | None = None) -> dict:
    """Today's flights (plus late ones from yesterday still in the air) with
    estimated take-off and landing times. Cancelled flights are left out.

    Departures take off at their (estimated) time; arrivals land at theirs.
    Flight time comes from the great-circle distance.
    """
    now = now or datetime.now()
    day0 = datetime.combine(now.date(), time.min)
    flights = _flights(db, day0 - timedelta(hours=12), day0 + timedelta(days=1))
    home = home_code(flights)
    out = []
    for f in flights:
        if f.status == FlightStatus.CANCELLED:
            continue
        a, b = lookup(f.origin), lookup(f.destination)
        if not a or not b:
            continue
        minutes = block_minutes(a, b)
        t = f.effective_time
        if f.direction == FlightDirection.DEPARTURE:
            takeoff, landing = t, t + timedelta(minutes=minutes)
        else:
            takeoff, landing = t - timedelta(minutes=minutes), t
        if landing < day0:
            continue
        out.append({
            "id": f.id,
            "flight_number": f.flight_number,
            "airline": f.airline,
            "direction": f.direction.value,
            "status": f.status.value,
            "from": a.iata,
            "to": b.iata,
            "takeoff": _iso(takeoff),
            "landing": _iso(landing),
            "minutes": minutes,
            "delay_min": round(delay_minutes(f)),
        })
    out.sort(key=lambda x: x["takeoff"])
    codes = {home} | {x["from"] for x in out} | {x["to"] for x in out}
    return {
        "now": _iso(now),
        "home": home,
        "airports": [as_dict(lookup(c)) for c in sorted(c for c in codes if c) if lookup(c)],
        "flights": out,
    }
