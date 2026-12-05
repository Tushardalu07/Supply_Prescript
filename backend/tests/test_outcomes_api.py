from fastapi.testclient import TestClient

from backend import main


class FakeCursor:
    def __init__(self, rows=None, updated_id=1):
        self.rows = rows or []
        self.updated_id = updated_id

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def execute(self, query, parameters=None):
        pass

    def fetchall(self):
        return self.rows

    def fetchone(self):
        if self.updated_id is None:
            return None
        return (self.updated_id,)


class FakeConnection:
    def __init__(self, rows=None, updated_id=1):
        self.rows = rows or []
        self.updated_id = updated_id

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def cursor(self):
        return FakeCursor(self.rows, self.updated_id)


def test_get_outcomes_returns_successful_response(monkeypatch):
    monkeypatch.setattr(main, "get_db_connection", FakeConnection)

    response = TestClient(main.app).get("/outcomes")

    assert response.status_code == 200
    assert "outcomes" in response.json()


def test_get_outcomes_returns_recorded_data(monkeypatch):
    sample_outcome = (
        "SH-TEST",
        "Secondary Supplier",
        7000,
        0,
        4,
        1,
    )

    monkeypatch.setattr(
        main,
        "get_db_connection",
        lambda: FakeConnection(rows=[sample_outcome]),
    )

    response = TestClient(main.app).get("/outcomes")

    assert response.status_code == 200

    outcome = response.json()["outcomes"][0]

    assert outcome["shipment_id"] == "SH-TEST"
    assert outcome["decision"] == "Secondary Supplier"
    assert outcome["predicted_cost"] == 7000.0
    assert outcome["actual_cost"] == 0.0
    assert outcome["predicted_days"] == 4
    assert outcome["actual_days"] == 1


def test_get_outcomes_preserves_pending_actual_values(monkeypatch):
    sample_outcome = (
        "SH-TEST",
        "Air Freight",
        12000,
        None,
        2,
        None,
    )

    monkeypatch.setattr(
        main,
        "get_db_connection",
        lambda: FakeConnection(rows=[sample_outcome]),
    )

    response = TestClient(main.app).get("/outcomes")

    assert response.status_code == 200

    outcome = response.json()["outcomes"][0]

    assert outcome["actual_cost"] is None
    assert outcome["actual_days"] is None


def test_update_actual_outcome_success(monkeypatch):
    monkeypatch.setattr(main, "get_db_connection", FakeConnection)

    response = TestClient(main.app).put(
        "/outcomes/1",
        json={
            "actual_days": 2,
            "actual_cost": 5000,
        },
    )

    assert response.status_code == 200
    assert response.json()["message"] == (
        "Actual outcome saved successfully"
    )


def test_update_actual_outcome_returns_404(monkeypatch):
    monkeypatch.setattr(
        main,
        "get_db_connection",
        lambda: FakeConnection(updated_id=None),
    )

    response = TestClient(main.app).put(
        "/outcomes/999",
        json={
            "actual_days": 2,
            "actual_cost": 5000,
        },
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Decision outcome not found"


def test_update_actual_outcome_rejects_invalid_values():
    client = TestClient(main.app)

    invalid_payloads = [
        {"actual_days": 0, "actual_cost": 5000},
        {"actual_days": -1, "actual_cost": 5000},
        {"actual_days": 2, "actual_cost": -100},
    ]

    for payload in invalid_payloads:
        response = client.put("/outcomes/1", json=payload)

        assert response.status_code == 422
