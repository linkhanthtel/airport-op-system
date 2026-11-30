from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

Severity = Literal["info", "warning", "critical"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Airport Ops API"
    app_env: str = "development"

    database_url: str = "sqlite:///./airport_ops.db"

    secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 480

    cors_origins: list[str] = ["http://localhost:5173"]

    # --- Scheduling rules ---------------------------------------------------
    gate_occupancy_minutes: int = 60

    # --- Automation (background rule engine) --------------------------------
    automation_enabled: bool = True
    automation_interval_seconds: int = 60
    overdue_after_minutes: int = 15          # flight past its time with no movement
    auto_mark_delayed: bool = True           # overdue "scheduled" flights -> "delayed"
    unassigned_gate_lookahead_minutes: int = 120
    shift_reminder_minutes: int = 30
    unassigned_incident_minutes: int = 10    # high/critical incident with nobody assigned

    # --- Messaging (external alert channels; all optional) ------------------
    alert_min_severity: Severity = "warning"
    slack_webhook_url: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = True
    alert_email_from: str | None = None
    alert_email_to: list[str] = []

    # --- AI (Claude) --------------------------------------------------------
    anthropic_api_key: str | None = None
    ai_model: str = "claude-opus-5-5"

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def ai_enabled(self) -> bool:
        return bool(self.anthropic_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
