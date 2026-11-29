import os
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.analysis import anomalies, forecast, zqi
from app.db import Base
from app.main import app, database, owner
from app.schemas import Measurement

FIRST = UUID("10000000-0000-4000-8000-000000000001")
SECOND = UUID("20000000-0000-4000-8000-000000000002")


def measurement(**changes):
    return Measurement(
        id=uuid4(),
        timestamp=datetime.now(UTC),
        server="Local node",
        serverId="local",
        mode="standard",
        downloadMbps=100,
        uploadMbps=25,
        idleMs=15,
        jitterMs=2,
        confidence="standard",
        **changes,
    )


@pytest.fixture
def client():
    url = os.getenv("ZYPHRATE_TEST_DATABASE_URL")
    if url:
        engine = create_engine(url)
    else:
        engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(engine)
    with engine.connect() as connection:
        transaction = connection.begin()
        # SQLite defers transactions until a write; begin explicitly before creating savepoints.
        if not url:
            connection.exec_driver_sql("BEGIN")

        def session():
            with Session(
                bind=connection, join_transaction_mode="create_savepoint", expire_on_commit=False
            ) as db:
                yield db

        def identity():
            return user[0]

        user = [FIRST]
        app.dependency_overrides[database] = session
        app.dependency_overrides[owner] = identity
        try:
            with TestClient(app) as test:
                yield test, user
        finally:
            app.dependency_overrides.clear()
            transaction.rollback()
    engine.dispose()


def test_zqi_distinguishes_missing_observations():
    very_good = measurement()
    assert zqi(very_good) == {
        "version": "zqi-v1",
        "score": 100,
        "classification": "Excellent",
        "completeness": 70,
    }
    poor = very_good.model_copy(
        update={"downloadMbps": 1, "uploadMbps": 1, "idleMs": 250, "jitterMs": 50}
    )
    assert zqi(poor)["classification"] == "Poor"


def test_diagnostics_validation_and_report(client):
    http, _ = client
    result = measurement(downloadLoadedMs=80, uploadLoadedMs=75)
    payload = result.model_dump(mode="json")
    diagnosed = http.post("/v1/diagnostics", json=payload)
    assert diagnosed.status_code == 200 and "x-request-id" in diagnosed.headers
    assert diagnosed.json()["findings"][0]["title"] == "Possible queueing under load"
    assert http.post("/v1/diagnostics", json={**payload, "idleMs": -3}).status_code == 422
    assert http.post("/v1/diagnostics", content=b"a" * 512001).status_code == 413
    report = http.post("/v1/reports", json={"results": [payload]})
    assert report.headers["content-type"] == "application/pdf"
    assert report.content.startswith(b"%PDF-")
    assert (
        http.post(
            "/v1/isp-audit", json={"results": [payload], "downloadPlan": 0, "uploadPlan": 10}
        ).status_code
        == 422
    )


def test_cloud_idempotency_and_owner_isolation(client):
    http, user = client
    data = measurement().model_dump(mode="json")
    assert http.post("/v1/results", json=data).status_code == 201
    assert http.post("/v1/results", json=data).status_code == 201
    assert http.post("/v1/results", json={**data, "jitterMs": 10}).status_code == 409
    assert len(http.get("/v1/results").json()["results"]) == 1
    url = "/v1/results/" + data["id"]
    user[0] = SECOND
    assert http.get(url).status_code == 404
    assert http.delete(url).status_code == 204
    assert http.get("/v1/results").json()["results"] == []
    user[0] = FIRST
    assert http.get(url).status_code == 200


def test_device_token_revocation_and_scoped_samples(client):
    http, user = client
    registered = http.post("/v1/agents/register", json={"name": "Test node"}).json()
    auth = {"Authorization": "Bearer " + registered["token"]}
    probe = {"timestamp": datetime.now(UTC).isoformat(), "latencyMs": 12, "available": True}
    assert http.post("/v1/agents/measurements", headers=auth, json=probe).status_code == 201
    assert http.post("/v1/agents/measurements", headers=auth, json=probe).status_code == 201
    assert len(http.get("/v1/monitoring").json()) == 1
    assert "token" not in http.get("/v1/agents").json()[0]
    user[0] = SECOND
    assert http.get("/v1/monitoring").json() == []
    http.delete("/v1/agents/" + registered["id"])
    user[0] = FIRST
    http.delete("/v1/agents/" + registered["id"])
    assert http.post("/v1/agents/measurements", headers=auth, json=probe).status_code == 401


def test_time_ordered_baselines_and_anomaly_eligibility():
    rows = []
    for day in range(40):
        row = measurement()
        rows.append(
            row.model_copy(
                update={
                    "timestamp": datetime(2026, 3, 1, tzinfo=UTC) + timedelta(days=day),
                    "downloadMbps": 40 + day * 0.2 + (day % 5),
                    "idleMs": 17 + day % 7,
                }
            )
        )
    assert forecast(rows[:20])["status"] == "insufficient"
    result = forecast(list(reversed(rows)))
    assert result["status"] == "ready"
    assert result["metrics"]["downloadMbps"]["backtestDays"] == 10
    assert result["metrics"]["downloadMbps"]["low"] <= result["metrics"]["downloadMbps"]["value"]
    assert anomalies(rows[:27])["status"] == "insufficient"
    flagged = anomalies(rows)
    assert flagged["trainCount"] == 32 and flagged["evaluatedCount"] == 8


def test_wifi_estimates_exclude_unsampled_area(client):
    http, _ = client
    data = {
        "points": [
            {"x": 0, "y": 0, "signal": -45},
            {"x": 30, "y": 0, "signal": -55},
            {"x": 0, "y": 30, "signal": -70},
        ]
    }
    result = http.post("/v1/wifi-heatmap", json=data).json()
    assert result["cells"]
    assert all(item["x"] + item["y"] <= 30 for item in result["cells"])


def test_share_contains_only_allowed_fields_and_owner_can_revoke(client):
    http, user = client
    response = http.post("/v1/reports/shares", json=measurement().model_dump(mode="json"))
    assert response.status_code == 201
    url = "/v1/reports/shares/" + response.json()["token"]
    user[0] = SECOND
    public = http.get(url).json()
    assert public["downloadMbps"] == 100
    assert not {"server", "serverId", "id", "timestamp", "limitations"} & public.keys()
    assert http.delete(url).status_code == 204
    assert http.get(url).status_code == 200
    user[0] = FIRST
    assert http.delete(url).status_code == 204
    assert http.get(url).status_code == 404
