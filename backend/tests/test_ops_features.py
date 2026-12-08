import json
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest

from app.core.config import settings
from app.models import Flight, Gate, Incident, Notification, Shift, Staff
from app.models.enums import (
    FlightDirection,
    FlightStatus,
    IncidentPriority,
    StaffRole,
)
from app.services import ai
from app.services.automation import run_rules

NOW = datetime(2030, 1, 1, 12, 0)


def _notes(db):
    db.expire_all()
    return db.query(Notification).order_by(Notification.id).all()


# --- Alerts raised by API actions -------------------------------------------

def test_critical_incident_creates_notification(client, operator_headers, db):
    client.post("/api/incidents", json={"title": "Fire alarm T2", "priority": "critical"}, headers=operator_headers)
    client.post("/api/incidents", json={"title": "Loose tile", "priority": "low"}, headers=operator_headers)
    notes = _notes(db)
    assert len(notes) == 1
    assert notes[0].severity == "critical" and "Fire alarm T2" in notes[0].title

    count = client.get("/api/notifications/count", headers=operator_headers).json()
    assert count == {"unacknowledged": 1}


def test_flight_delay_and_gate_closure_alerts(client, operator_headers, db):
    h = operator_headers
    gate = client.post("/api/gates", json={"code": "C1", "terminal": "T3"}, headers=h).json()
    when = (datetime.now() + timedelta(hours=2)).replace(microsecond=0).isoformat()
    flight = client.post("/api/flights", json={
        "flight_number": "AB100", "airline": "A", "direction": "departure", "origin": "X",
        "destination": "Y", "scheduled_time": when, "gate_id": gate["id"],
    }, headers=h).json()

    client.patch(f"/api/flights/{flight['id']}", json={"status": "delayed"}, headers=h)
    client.patch(f"/api/gates/{gate['id']}", json={"status": "maintenance"}, headers=h)

    kinds = [n.kind for n in _notes(db)]
    assert kinds == ["flight_delayed", "gate_unavailable"]


def test_acknowledge(client, operator_headers, db):
    client.post("/api/incidents", json={"title": "A", "priority": "critical"}, headers=operator_headers)
    client.post("/api/incidents", json={"title": "B", "priority": "high"}, headers=operator_headers)
    first = client.get("/api/notifications", headers=operator_headers).json()[0]
    r = client.post(f"/api/notifications/{first['id']}/ack", headers=operator_headers)
    assert r.json()["acknowledged_by"]["full_name"] == "op@test.io"
    assert client.post("/api/notifications/ack-all", headers=operator_headers).json() == {"acknowledged": 1}
    assert client.get("/api/notifications?unacknowledged=true", headers=operator_headers).json() == []


# --- Automation rules ---------------------------------------------------------

def _flight(db, number, minutes_from_now, status=FlightStatus.SCHEDULED, gate=None):
    f = Flight(
        flight_number=number, airline="Test", direction=FlightDirection.DEPARTURE,
        origin="RGN", destination="BKK", scheduled_time=NOW + timedelta(minutes=minutes_from_now),
        status=status, gate_id=gate.id if gate else None,
    )
    db.add(f)
    return f


def test_automation_rules(db):
    gate = Gate(code="Z1", terminal="T9")
    db.add(gate)
    db.flush()
    overdue = _flight(db, "OV1", -30, gate=gate)
    _flight(db, "OK1", -5, gate=gate)                     # within grace period
    _flight(db, "NG1", 60)                                # no gate, departs in 1h
    _flight(db, "DONE", -60, FlightStatus.DEPARTED, gate) # finished: ignored
    staff = Staff(employee_id="S1", full_name="Kyaw", role=StaffRole.SECURITY)
    db.add(staff)
    db.flush()
    db.add(Shift(staff_id=staff.id, start_time=NOW + timedelta(minutes=20), end_time=NOW + timedelta(hours=8)))
    db.add(Incident(title="Bag", priority=IncidentPriority.CRITICAL, created_at=NOW - timedelta(minutes=30)))
    db.commit()

    results = run_rules(db, NOW)
    assert results == {"flight_overdue": 1, "gate_unassigned": 1, "shift_starting": 1, "incident_unassigned": 1}
    db.refresh(overdue)
    assert overdue.status == FlightStatus.DELAYED  # auto-marked

    # Running again must not duplicate alerts.
    assert sum(run_rules(db, NOW).values()) == 0
    assert len(_notes(db)) == 4


# --- Realtime -----------------------------------------------------------------

def test_websocket_pushes_changes(client, operator_headers, session_factory, monkeypatch):
    from app.realtime import ws

    monkeypatch.setattr(ws, "SessionLocal", session_factory)
    token = operator_headers["Authorization"].split()[1]
    with client.websocket_connect(f"/api/ws?token={token}") as conn:
        assert conn.receive_json()["type"] == "hello"
        client.post("/api/incidents", json={"title": "Spill", "priority": "critical"}, headers=operator_headers)
        events = [conn.receive_json(), conn.receive_json()]
    assert events[0]["type"] == "notification"
    assert events[0]["notification"]["title"].endswith("Spill")
    assert events[1] == {"type": "changed", "resources": ["incidents", "notifications"]}


def test_websocket_rejects_bad_token(client):
    from starlette.websockets import WebSocketDisconnect

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/ws?token=nope") as conn:
            conn.receive_json()


# --- AI -------------------------------------------------------------------------

class FakeMessages:
    def __init__(self, payload, stop_reason="end_turn"):
        self.payload, self.stop_reason, self.calls = payload, stop_reason, []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(
            stop_reason=self.stop_reason,
            content=[SimpleNamespace(type="text", text=json.dumps(self.payload))],
        )


@pytest.fixture
def fake_ai(monkeypatch):
    def install(payload, stop_reason="end_turn"):
        messages = FakeMessages(payload, stop_reason)
        monkeypatch.setattr(settings, "anthropic_api_key", "test-key")
        monkeypatch.setattr(ai, "get_client", lambda: SimpleNamespace(beta=SimpleNamespace(messages=messages)))
        return messages
    return install


def test_ai_disabled_without_key(client, operator_headers):
    assert client.get("/api/ai/status", headers=operator_headers).json() == {
        "enabled": False, "model": None, "provider": None, "demo": False}
    r = client.post("/api/ai/incidents/triage", json={"title": "Smoke in hall"}, headers=operator_headers)
    assert r.status_code == 503


def test_ai_triage(client, operator_headers, fake_ai):
    messages = fake_ai({
        "category": "safety", "priority": "critical", "summary": "Smoke reported.",
        "recommended_actions": ["Evacuate", "Call fire service"], "rationale": "Risk to life.",
    })
    r = client.post("/api/ai/incidents/triage", json={"title": "Smoke in hall B"}, headers=operator_headers)
    assert r.status_code == 200
    assert r.json()["priority"] == "critical"
    call = messages.calls[0]
    assert call["model"] == "claude-opus-5-5"
    assert call["fallbacks"] == "default"
    assert call["output_config"]["format"]["type"] == "json_schema"
    assert "Smoke in hall B" in call["messages"][0]["content"]


def test_ai_refusal_and_bad_output(client, operator_headers, fake_ai):
    fake_ai({}, stop_reason="refusal")
    r = client.post("/api/ai/incidents/triage", json={"title": "Something"}, headers=operator_headers)
    assert r.status_code == 422
    fake_ai({"category": "nonsense"})
    r = client.post("/api/ai/incidents/triage", json={"title": "Something"}, headers=operator_headers)
    assert r.status_code == 502


def test_ai_ops_brief(client, operator_headers, fake_ai):
    messages = fake_ai({"headline": "Quiet", "situation": "All normal.", "risks": [], "recommended_actions": ["Hold"]})
    r = client.post("/api/ai/ops-brief", headers=operator_headers)
    assert r.status_code == 200 and r.json()["headline"] == "Quiet"
    assert "operations_snapshot" in messages.calls[0]["messages"][0]["content"]


class FakeHF:
    """Stands in for httpx.post against the Hugging Face router."""

    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []

    def __call__(self, url, json=None, headers=None, timeout=None):
        self.calls.append({"url": url, "json": json, "headers": headers})
        status_code, body = self.replies.pop(0)
        return SimpleNamespace(status_code=status_code, text=body if isinstance(body, str) else "",
                               json=lambda: body)


def _hf_reply(content, finish="stop"):
    return 200, {"choices": [{"message": {"content": content}, "finish_reason": finish}]}


@pytest.fixture
def fake_hf(monkeypatch):
    def install(*replies):
        fake = FakeHF(replies)
        monkeypatch.setattr(settings, "hf_token", "hf_test")
        monkeypatch.setattr(ai.httpx, "post", fake)
        return fake
    return install


def test_hf_demo_status_and_triage(client, operator_headers, fake_hf):
    # Capitalised enums wrapped in a code fence: normalised and parsed.
    fake = fake_hf(_hf_reply('```json\n{"category": "Safety", "priority": "High", "summary": "Smoke.", '
                             '"recommended_actions": ["Evacuate"], "rationale": "Risk."}\n```'))
    s = client.get("/api/ai/status", headers=operator_headers).json()
    assert s == {"enabled": True, "model": "openai/gpt-oss-20b", "provider": "huggingface", "demo": True}
    r = client.post("/api/ai/incidents/triage", json={"title": "Smoke in hall B"}, headers=operator_headers)
    assert r.status_code == 200 and r.json()["priority"] == "high" and r.json()["category"] == "safety"
    call = fake.calls[0]
    assert call["url"].endswith("/chat/completions") and call["headers"]["Authorization"] == "Bearer hf_test"
    assert call["json"]["response_format"]["type"] == "json_schema"
    assert "Smoke in hall B" in call["json"]["messages"][1]["content"]


def test_hf_retries_without_schema_and_maps_errors(client, operator_headers, fake_hf):
    fake = fake_hf((400, "response_format is not supported"),
                   _hf_reply('{"headline": "Quiet", "situation": "Normal.", "risks": [], "recommended_actions": []}'))
    r = client.post("/api/ai/ops-brief", headers=operator_headers)
    assert r.status_code == 200 and r.json()["headline"] == "Quiet"
    assert "response_format" not in fake.calls[1]["json"]

    fake_hf((402, "payment required"))
    assert client.post("/api/ai/ops-brief", headers=operator_headers).status_code == 429
    fake_hf((401, "bad token"))
    assert client.post("/api/ai/ops-brief", headers=operator_headers).status_code == 503
    fake_hf(_hf_reply("not json at all"))
    assert client.post("/api/ai/ops-brief", headers=operator_headers).status_code == 502


def test_claude_preferred_over_hf_when_both_set(client, operator_headers, fake_ai, monkeypatch):
    monkeypatch.setattr(settings, "hf_token", "hf_test")
    fake_ai({"headline": "Quiet", "situation": "All normal.", "risks": [], "recommended_actions": []})
    s = client.get("/api/ai/status", headers=operator_headers).json()
    assert s["provider"] == "anthropic" and s["demo"] is False
    monkeypatch.setattr(settings, "ai_provider", "huggingface")
    assert client.get("/api/ai/status", headers=operator_headers).json()["provider"] == "huggingface"
