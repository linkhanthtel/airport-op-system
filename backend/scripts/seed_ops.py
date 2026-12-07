"""Operational demo data: weather, aircraft, passengers, runway use, taxi and
turnaround times, delay causes and checkpoint queues. Each feeds the next
(storms slow taxiing and cause weather delays, short turnarounds cause
handling delays, busy hours lengthen queues), so the charts show real patterns.
"""

import math
from datetime import date, datetime, time, timedelta

from app.models import Flight, QueueSample, WeatherObservation
from app.models.enums import Checkpoint, DelayReason as DR, FlightDirection as D, FlightStatus as FS
from app.services.insights import runway_in_use as runway_for

DOMESTIC = {"MDL", "NYT", "AKY"}

# Aircraft by airline: (type, seats). Domestic carriers fly turboprops.
FLEET = {
    "Myanmar National": [("ATR72", 70), ("E190", 98)],
    "Air KBZ": [("ATR72", 70)],
    "Myanmar Airways Intl": [("A320", 180), ("A319", 144)],
    "Thai Airways": [("A320", 168), ("A333", 305)],
    "Singapore Airlines": [("B738M", 154)],
    "Malaysia Airlines": [("B738", 160)],
    "Thai AirAsia": [("A320", 180)],
    "China Southern": [("A321", 189)],
    "VietJet": [("A321", 230)],
}
LOAD = {  # mean load factor
    "Myanmar National": 0.74, "Air KBZ": 0.7, "Myanmar Airways Intl": 0.82, "Thai Airways": 0.78,
    "Singapore Airlines": 0.86, "Malaysia Airlines": 0.8, "Thai AirAsia": 0.9, "China Southern": 0.76, "VietJet": 0.88,
}


def _code(text: str) -> str:
    return text.split("(")[-1].strip(")") if "(" in text else text


# ---------------------------------------------------------------- weather
def weather_day(day: date, now: datetime, rng) -> list[WeatherObservation]:
    """Dry-season pattern: north-easterly mornings with haze, a south-westerly
    afternoon breeze, and on some days an afternoon thunderstorm."""
    storm = rng.random() < 0.13
    storm_start = rng.randint(13, 17)
    storm_len = rng.randint(2, 4)
    qnh = rng.uniform(1009, 1014)
    out = []
    for hour in range(24):
        at = datetime.combine(day, time(hour))
        if at > now:
            break
        afternoon = 12 <= hour <= 19
        wind_dir = rng.randint(200, 250) if afternoon else rng.randint(10, 70)
        wind = max(0, round(rng.gauss(10 if afternoon else 5, 2.5)))
        gust = None
        vis = 9999
        ceiling = None
        rain = 0.0
        condition = "Clear" if rng.random() < 0.6 else "Few clouds"
        if 5 <= hour <= 9 and rng.random() < 0.55:
            vis, condition = rng.randint(2800, 6000), "Haze"
        if storm and storm_start <= hour < storm_start + storm_len:
            wind = rng.randint(17, 28)
            gust = wind + rng.randint(8, 18)
            wind_dir = rng.randint(180, 280)
            vis = rng.randint(1200, 4000)
            ceiling = rng.choice([800, 1000, 1200, 1500])
            rain = round(rng.uniform(4, 22), 1)
            condition = "Thunderstorm"
        elif wind >= 14 and rng.random() < 0.5:
            gust = wind + rng.randint(6, 10)
        temp = 21 + 11 * max(0, math.sin((hour - 7) / 14 * math.pi)) - (4 if condition == "Thunderstorm" else 0)
        out.append(WeatherObservation(
            observed_at=at, wind_dir_deg=wind_dir, wind_kt=wind, gust_kt=gust, visibility_m=vis,
            ceiling_ft=ceiling, temperature_c=round(temp + rng.uniform(-0.8, 0.8), 1),
            qnh_hpa=round(qnh - (1.5 if condition == "Thunderstorm" else 0) + rng.uniform(-0.4, 0.4), 1),
            rain_mm=rain, condition=condition,
        ))
    return out




# ---------------------------------------------------------------- flights
def delay_for(rng, base_delay: int, hour: int, airline_lateness: float, obs, turnaround: int | None):
    """Final delay in minutes and its main cause."""
    delay = base_delay
    reason = None
    if obs and obs.condition == "Thunderstorm":
        extra = rng.randint(25, 90)
        delay += extra
        reason = DR.WEATHER
    if turnaround is not None and turnaround < 45:
        delay += rng.randint(8, 30)
        reason = reason or DR.HANDLING
    if hour >= 15 and rng.random() < 0.25:
        delay += rng.randint(10, 40)
        reason = reason or DR.REACTIONARY
    if delay > 15 and reason is None:
        reason = rng.choices(
            [DR.AIRLINE, DR.TECHNICAL, DR.PASSENGER, DR.ATC, DR.AIRPORT],
            weights=[3 + airline_lateness * 10, 2, 2, 1.5, 1],
        )[0]
    return delay, (reason if delay > 15 else None)


def fill_ops(f: Flight, rng, obs, hour_movements: int, turnaround: int | None) -> None:
    """Aircraft, load, bags, runway and taxi time for one flight."""
    other = _code(f.origin if f.direction == D.ARRIVAL else f.destination)
    ac, seats = rng.choice(FLEET.get(f.airline, [("A320", 180)]))
    f.aircraft_type, f.seats = ac, seats
    if f.status != FS.CANCELLED:
        load = min(1.0, max(0.35, rng.gauss(LOAD.get(f.airline, 0.78), 0.07)))
        f.passengers = round(seats * load)
        per_pax = rng.uniform(0.35, 0.65) if other in DOMESTIC else rng.uniform(0.75, 1.15)
        f.bags = round(f.passengers * per_pax)
        f.runway = runway_for(obs)
        storm = obs is not None and obs.condition == "Thunderstorm"
        if f.direction == D.DEPARTURE:
            f.taxi_minutes = round(7 + 0.9 * hour_movements + rng.uniform(0, 4) + (6 if storm else 0))
            f.turnaround_minutes = turnaround
        else:
            f.taxi_minutes = round(4 + 0.4 * hour_movements + rng.uniform(0, 3) + (3 if storm else 0))


# ---------------------------------------------------------------- queues
CAPACITY = {Checkpoint.CHECK_IN: 55, Checkpoint.SECURITY: 62, Checkpoint.IMMIGRATION: 48}  # passengers per 15 min
WINDOWS = {  # minutes before departure when passengers reach the checkpoint
    Checkpoint.CHECK_IN: (150, 60),
    Checkpoint.SECURITY: (110, 35),
    Checkpoint.IMMIGRATION: (95, 30),
}


def queue_day(day: date, flights: list[Flight], now: datetime, rng) -> list[QueueSample]:
    departures = [f for f in flights if f.direction == D.DEPARTURE and f.passengers]
    out = []
    t = datetime.combine(day, time(4))
    end = datetime.combine(day, time(23, 45))
    while t <= min(end, now):
        for cp, (early, late) in WINDOWS.items():
            demand = 0.0
            for f in departures:
                if cp == Checkpoint.IMMIGRATION and _code(f.destination) in DOMESTIC:
                    continue
                dep = f.scheduled_time
                start, stop = dep - timedelta(minutes=early), dep - timedelta(minutes=late)
                if start <= t < stop:
                    demand += f.passengers * 15 / (early - late)
            u = demand / CAPACITY[cp]
            wait = 1.5 + 14 * u ** 2 + rng.uniform(-1, 2.5)
            out.append(QueueSample(
                measured_at=t, checkpoint=cp, wait_minutes=round(max(0.5, wait), 1),
                throughput=round(min(demand, CAPACITY[cp] * 1.05)),
            ))
        t += timedelta(minutes=15)
    return out
