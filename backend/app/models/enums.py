from enum import StrEnum

from sqlalchemy import Enum as SAEnum


def db_enum(enum_cls: type[StrEnum], length: int = 20) -> SAEnum:
    """Store the enum *value* ("in_progress") as VARCHAR — portable to PostgreSQL."""
    return SAEnum(
        enum_cls,
        native_enum=False,
        length=length,
        values_callable=lambda cls: [m.value for m in cls],
        validate_strings=True,
    )


class UserRole(StrEnum):
    ADMIN = "admin"
    OPERATOR = "operator"


class FlightDirection(StrEnum):
    ARRIVAL = "arrival"
    DEPARTURE = "departure"


class FlightStatus(StrEnum):
    SCHEDULED = "scheduled"
    DELAYED = "delayed"
    BOARDING = "boarding"
    DEPARTED = "departed"
    ARRIVED = "arrived"
    CANCELLED = "cancelled"


class GateType(StrEnum):
    GATE = "gate"
    STAND = "stand"


class GateStatus(StrEnum):
    AVAILABLE = "available"
    MAINTENANCE = "maintenance"
    CLOSED = "closed"


class StaffRole(StrEnum):
    GROUND_CREW = "ground_crew"
    CHECK_IN = "check_in"
    SECURITY = "security"
    MAINTENANCE = "maintenance"
    OPERATIONS = "operations"


class IncidentCategory(StrEnum):
    MAINTENANCE = "maintenance"
    SECURITY = "security"
    DELAY = "delay"
    BAGGAGE = "baggage"
    SAFETY = "safety"
    OTHER = "other"


class IncidentPriority(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class IncidentStatus(StrEnum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"


class DelayReason(StrEnum):
    """Primary cause of a delay, grouped the way IATA delay codes are."""
    AIRLINE = "airline"            # airline operations, crew
    TECHNICAL = "technical"        # aircraft defect
    HANDLING = "handling"          # ground handling, short turnaround
    PASSENGER = "passenger"        # late passengers, baggage loading
    WEATHER = "weather"
    ATC = "atc"                    # air traffic flow restrictions
    AIRPORT = "airport"            # airport facilities, gates, runway
    REACTIONARY = "reactionary"    # late inbound aircraft


class Checkpoint(StrEnum):
    CHECK_IN = "check_in"
    SECURITY = "security"
    IMMIGRATION = "immigration"


class NotificationSeverity(StrEnum):
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"


SEVERITY_RANK = {
    NotificationSeverity.INFO: 0,
    NotificationSeverity.WARNING: 1,
    NotificationSeverity.CRITICAL: 2,
}
