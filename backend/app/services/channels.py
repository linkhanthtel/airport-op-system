"""External delivery channels for alerts (messaging).

Each channel is optional and enabled purely by configuration. Delivery runs on
a small thread pool so a slow SMTP server or webhook never blocks a request or
the automation loop. Add new channels (SMS, Teams, push) by implementing
`send(note)` and registering them in `active_channels()`.
"""

import logging
import smtplib
from concurrent.futures import ThreadPoolExecutor
from email.message import EmailMessage
from typing import Protocol

import httpx

from app.core.config import settings
from app.models.enums import SEVERITY_RANK, NotificationSeverity

log = logging.getLogger("airport_ops.alerts")
_pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="alerts")


class Channel(Protocol):
    name: str

    def send(self, note: dict) -> None: ...


def _text(note: dict) -> str:
    return f"[{note['severity'].upper()}] {note['title']}" + (f"\n{note['body']}" if note.get("body") else "")


class LogChannel:
    name = "log"

    def send(self, note: dict) -> None:
        log.warning("ALERT %s", _text(note).replace("\n", " | "))


class SlackWebhookChannel:
    name = "slack"

    def __init__(self, url: str) -> None:
        self.url = url

    def send(self, note: dict) -> None:
        httpx.post(self.url, json={"text": _text(note)}, timeout=10).raise_for_status()


class EmailChannel:
    name = "email"

    def send(self, note: dict) -> None:
        msg = EmailMessage()
        msg["Subject"] = f"[Airport Ops] {note['title']}"
        msg["From"] = settings.alert_email_from
        msg["To"] = ", ".join(settings.alert_email_to)
        msg.set_content(_text(note))
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password or "")
            smtp.send_message(msg)


def active_channels() -> list[Channel]:
    channels: list[Channel] = [LogChannel()]
    if settings.slack_webhook_url:
        channels.append(SlackWebhookChannel(settings.slack_webhook_url))
    if settings.smtp_host and settings.alert_email_from and settings.alert_email_to:
        channels.append(EmailChannel())
    return channels


def _deliver(channel: Channel, note: dict) -> None:
    try:
        channel.send(note)
    except Exception:  # never let a channel failure break the app
        log.exception("Alert delivery via %s failed", channel.name)


def dispatch(note: dict) -> None:
    threshold = SEVERITY_RANK[NotificationSeverity(settings.alert_min_severity)]
    if SEVERITY_RANK[NotificationSeverity(note["severity"])] < threshold:
        return
    for channel in active_channels():
        _pool.submit(_deliver, channel, note)
