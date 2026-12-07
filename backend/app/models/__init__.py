# Import all models so Alembic autogenerate and Base.metadata see them.
from app.models.flight import Flight
from app.models.gate import Gate
from app.models.incident import Incident
from app.models.notification import Notification
from app.models.ops import QueueSample, WeatherObservation
from app.models.staff import Shift, Staff
from app.models.user import User

__all__ = ["Flight", "Gate", "Incident", "Notification", "QueueSample", "Shift", "Staff", "User", "WeatherObservation"]
