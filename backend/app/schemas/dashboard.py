from pydantic import BaseModel

from app.schemas.flight import FlightRead
from app.schemas.incident import IncidentRead


class DashboardSummary(BaseModel):
    flights_today: int
    flights_by_status: dict[str, int]
    gates_total: int
    gates_available: int
    gates_in_use_now: int
    staff_on_shift_now: int
    open_incidents: int
    incidents_by_priority: dict[str, int]
    upcoming_flights: list[FlightRead]
    recent_incidents: list[IncidentRead]
