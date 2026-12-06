"""Reference coordinates for airports the map can place.

Flights store airports as free text such as "Bangkok (BKK)". ``lookup``
pulls out the IATA code (or matches the city name) and returns the
airport's details. Airports not listed here are reported as "not on the
map" rather than guessed. Add rows as the network grows.
"""

import math
import re
from typing import NamedTuple


class Airport(NamedTuple):
    iata: str
    name: str
    city: str
    country: str
    lat: float
    lon: float


_ROWS = [
    # Myanmar
    ("RGN", "Yangon International", "Yangon", "Myanmar", 16.9073, 96.1332),
    ("MDL", "Mandalay International", "Mandalay", "Myanmar", 21.7022, 95.9779),
    ("NYT", "Nay Pyi Taw International", "Nay Pyi Taw", "Myanmar", 19.6235, 96.2010),
    ("AKY", "Sittwe", "Sittwe", "Myanmar", 20.1327, 92.8726),
    ("HEH", "Heho", "Heho", "Myanmar", 20.7470, 96.7920),
    ("NYU", "Bagan Nyaung U", "Bagan", "Myanmar", 21.1788, 94.9302),
    ("MYT", "Myitkyina", "Myitkyina", "Myanmar", 25.3836, 97.3519),
    ("LSH", "Lashio", "Lashio", "Myanmar", 22.9779, 97.7522),
    ("TVY", "Dawei", "Dawei", "Myanmar", 14.1039, 98.2036),
    ("KAW", "Kawthaung", "Kawthaung", "Myanmar", 10.0493, 98.5380),
    ("KET", "Kengtung", "Kengtung", "Myanmar", 21.3016, 99.6360),
    # South-east Asia
    ("BKK", "Suvarnabhumi", "Bangkok", "Thailand", 13.6900, 100.7501),
    ("DMK", "Don Mueang", "Bangkok", "Thailand", 13.9126, 100.6067),
    ("CNX", "Chiang Mai International", "Chiang Mai", "Thailand", 18.7668, 98.9626),
    ("HKT", "Phuket International", "Phuket", "Thailand", 8.1132, 98.3169),
    ("SIN", "Changi", "Singapore", "Singapore", 1.3644, 103.9915),
    ("KUL", "Kuala Lumpur International", "Kuala Lumpur", "Malaysia", 2.7456, 101.7099),
    ("PEN", "Penang International", "Penang", "Malaysia", 5.2971, 100.2770),
    ("HAN", "Noi Bai International", "Hanoi", "Vietnam", 21.2212, 105.8072),
    ("SGN", "Tan Son Nhat International", "Ho Chi Minh City", "Vietnam", 10.8188, 106.6520),
    ("DAD", "Da Nang International", "Da Nang", "Vietnam", 16.0439, 108.1994),
    ("PNH", "Phnom Penh International", "Phnom Penh", "Cambodia", 11.5466, 104.8441),
    ("VTE", "Wattay International", "Vientiane", "Laos", 17.9883, 102.5633),
    ("CGK", "Soekarno-Hatta International", "Jakarta", "Indonesia", -6.1256, 106.6559),
    ("DPS", "Ngurah Rai International", "Bali", "Indonesia", -8.7482, 115.1672),
    ("MNL", "Ninoy Aquino International", "Manila", "Philippines", 14.5086, 121.0198),
    # East Asia
    ("CAN", "Baiyun International", "Guangzhou", "China", 23.3924, 113.2988),
    ("KMG", "Changshui International", "Kunming", "China", 25.1019, 102.9292),
    ("PEK", "Capital International", "Beijing", "China", 40.0799, 116.6031),
    ("PVG", "Pudong International", "Shanghai", "China", 31.1443, 121.8083),
    ("HKG", "Hong Kong International", "Hong Kong", "China", 22.3080, 113.9185),
    ("TPE", "Taoyuan International", "Taipei", "Taiwan", 25.0797, 121.2342),
    ("ICN", "Incheon International", "Seoul", "South Korea", 37.4602, 126.4407),
    ("NRT", "Narita International", "Tokyo", "Japan", 35.7720, 140.3929),
    ("HND", "Haneda", "Tokyo", "Japan", 35.5494, 139.7798),
    ("KIX", "Kansai International", "Osaka", "Japan", 34.4320, 135.2304),
    # South Asia
    ("DAC", "Hazrat Shahjalal International", "Dhaka", "Bangladesh", 23.8433, 90.3978),
    ("CCU", "Netaji Subhas Chandra Bose International", "Kolkata", "India", 22.6547, 88.4467),
    ("DEL", "Indira Gandhi International", "Delhi", "India", 28.5562, 77.1000),
    ("BOM", "Chhatrapati Shivaji Maharaj International", "Mumbai", "India", 19.0896, 72.8656),
    ("MAA", "Chennai International", "Chennai", "India", 12.9941, 80.1709),
    ("BLR", "Kempegowda International", "Bengaluru", "India", 13.1986, 77.7066),
    ("KTM", "Tribhuvan International", "Kathmandu", "Nepal", 27.6966, 85.3591),
    ("CMB", "Bandaranaike International", "Colombo", "Sri Lanka", 7.1808, 79.8841),
    # Further afield
    ("DXB", "Dubai International", "Dubai", "United Arab Emirates", 25.2532, 55.3657),
    ("DOH", "Hamad International", "Doha", "Qatar", 25.2731, 51.6081),
    ("SYD", "Kingsford Smith", "Sydney", "Australia", -33.9461, 151.1772),
    ("LHR", "Heathrow", "London", "United Kingdom", 51.4700, -0.4543),
    ("FRA", "Frankfurt", "Frankfurt", "Germany", 50.0379, 8.5622),
    ("CDG", "Charles de Gaulle", "Paris", "France", 49.0097, 2.5479),
]

AIRPORTS: dict[str, Airport] = {r[0]: Airport(*r) for r in _ROWS}
_CODE = re.compile(r"\(([A-Za-z]{3})\)|^\s*([A-Za-z]{3})\s*$")


def code_of(text: str | None) -> str | None:
    """IATA code from "City (XXX)" or a bare "XXX"; otherwise a unique city-name match."""
    if not text:
        return None
    m = _CODE.search(text)
    if m:
        return (m.group(1) or m.group(2)).upper()
    city = text.strip().lower()
    matches = [a.iata for a in AIRPORTS.values() if a.city.lower() == city]
    return matches[0] if len(matches) == 1 else None


def lookup(text: str | None) -> Airport | None:
    code = code_of(text)
    return AIRPORTS.get(code) if code else None


def distance_km(a: Airport, b: Airport) -> float:
    """Great-circle distance (haversine)."""
    p1, p2 = math.radians(a.lat), math.radians(b.lat)
    dp, dl = p2 - p1, math.radians(b.lon - a.lon)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def block_minutes(a: Airport, b: Airport) -> int:
    """Rough gate-to-gate time: cruise at about 780 km/h plus 25 minutes for climb and descent."""
    return round(distance_km(a, b) / 780 * 60 + 25)


def as_dict(a: Airport) -> dict:
    return a._asdict()
