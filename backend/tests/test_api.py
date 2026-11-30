def test_requires_auth(client):
    assert client.get("/api/flights").status_code == 401


def test_bad_login(client, admin_headers):
    r = client.post("/api/auth/login", data={"username": "admin@test.io", "password": "nope"})
    assert r.status_code == 401


def test_me(client, operator_headers):
    r = client.get("/api/auth/me", headers=operator_headers)
    assert r.json()["role"] == "operator"


def _gate(client, h, code="A1", **kw):
    r = client.post("/api/gates", json={"code": code, "terminal": "T1", **kw}, headers=h)
    assert r.status_code == 201, r.text
    return r.json()


def _flight(client, h, **kw):
    body = {
        "flight_number": "tg 305", "airline": "Thai", "direction": "departure",
        "origin": "RGN", "destination": "BKK", "scheduled_time": "2030-01-01T10:00:00", **kw,
    }
    return client.post("/api/flights", json=body, headers=h)


def test_flight_crud_and_gate_conflict(client, operator_headers):
    h = operator_headers
    gate = _gate(client, h)

    r = _flight(client, h, gate_id=gate["id"])
    assert r.status_code == 201
    assert r.json()["flight_number"] == "TG305"
    assert r.json()["gate"]["code"] == "A1"

    # Departure at 10:30 overlaps 09:00-10:00 window? its window is 09:30-10:30 -> conflict
    r2 = _flight(client, h, flight_number="TG307", gate_id=gate["id"], scheduled_time="2030-01-01T10:30:00")
    assert r2.status_code == 409
    assert "TG305" in r2.json()["detail"]

    # Two hours later is fine
    r3 = _flight(client, h, flight_number="TG309", gate_id=gate["id"], scheduled_time="2030-01-01T12:00:00")
    assert r3.status_code == 201

    # Moving it into the conflicting slot via PATCH is rejected
    r4 = client.patch(f"/api/flights/{r3.json()['id']}", json={"scheduled_time": "2030-01-01T10:15:00"}, headers=h)
    assert r4.status_code == 409

    # Cancelling frees the gate
    fid = r.json()["id"]
    client.patch(f"/api/flights/{fid}", json={"status": "cancelled"}, headers=h)
    assert _flight(client, h, flight_number="TG311", gate_id=gate["id"]).status_code == 201


def test_gate_in_maintenance_rejected(client, operator_headers):
    gate = _gate(client, operator_headers, status="maintenance")
    assert _flight(client, operator_headers, gate_id=gate["id"]).status_code == 409


def test_duplicate_gate_code(client, operator_headers):
    _gate(client, operator_headers)
    r = client.post("/api/gates", json={"code": "A1", "terminal": "T1"}, headers=operator_headers)
    assert r.status_code == 409


def test_delete_requires_admin(client, operator_headers, admin_headers):
    gate = _gate(client, operator_headers)
    assert client.delete(f"/api/gates/{gate['id']}", headers=operator_headers).status_code == 403
    assert client.delete(f"/api/gates/{gate['id']}", headers=admin_headers).status_code == 204


def test_shift_overlap(client, operator_headers):
    h = operator_headers
    s = client.post("/api/staff", json={"employee_id": "E1", "full_name": "A", "role": "security"}, headers=h).json()
    base = {"staff_id": s["id"]}
    r = client.post("/api/shifts", json={**base, "start_time": "2030-01-01T06:00", "end_time": "2030-01-01T14:00"}, headers=h)
    assert r.status_code == 201
    assert r.json()["staff"]["full_name"] == "A"
    r = client.post("/api/shifts", json={**base, "start_time": "2030-01-01T13:00", "end_time": "2030-01-01T20:00"}, headers=h)
    assert r.status_code == 409
    r = client.post("/api/shifts", json={**base, "start_time": "2030-01-01T14:00", "end_time": "2030-01-01T20:00"}, headers=h)
    assert r.status_code == 201
    r = client.post("/api/shifts", json={**base, "start_time": "2030-01-01T20:00", "end_time": "2030-01-01T19:00"}, headers=h)
    assert r.status_code == 422


def test_incidents_and_dashboard(client, operator_headers):
    h = operator_headers
    r = client.post("/api/incidents", json={"title": "Spill", "priority": "critical"}, headers=h)
    assert r.status_code == 201
    assert r.json()["reported_by"]["full_name"] == "op@test.io"
    client.post("/api/incidents", json={"title": "Minor", "priority": "low"}, headers=h)

    listed = client.get("/api/incidents", headers=h).json()
    assert [i["priority"] for i in listed] == ["critical", "low"]

    d = client.get("/api/dashboard/summary", headers=h).json()
    assert d["open_incidents"] == 2
    assert d["incidents_by_priority"] == {"critical": 1, "low": 1}


def test_admin_creates_user(client, admin_headers, operator_headers):
    body = {"email": "New@Test.io", "full_name": "New", "password": "password123"}
    assert client.post("/api/users", json=body, headers=operator_headers).status_code == 403
    r = client.post("/api/users", json=body, headers=admin_headers)
    assert r.status_code == 201 and r.json()["email"] == "new@test.io"
