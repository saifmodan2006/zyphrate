import hashlib
import os
import re
import secrets
import time
from collections import deque
from datetime import UTC, datetime, timedelta
from io import BytesIO
from threading import Lock
from typing import Annotated
from uuid import UUID

import dns.resolver
import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy import delete, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session as DatabaseSession

from .analysis import anomalies, detective, forecast, heatmap, summary
from .db import MonitoringSample, RegisteredAgent, ReportShare, Session, SpeedTest, engine
from .schemas import (
    AnalysisInput,
    CopilotInput,
    DeviceInput,
    DNSInput,
    HeatmapInput,
    Measurement,
    PlanInput,
    ProbeInput,
)

app = FastAPI(title="Zyphrate Intelligence", version="0.1.0")
requests: deque[tuple[float, str]] = deque()
lock = Lock()


class BodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"POST", "PUT", "PATCH"}:
            return await self.app(scope, receive, send)
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > 512_000:
                return await JSONResponse({"detail": "Request is too large"}, 413)(scope, receive, send)
            body.extend(chunk)
            if not message.get("more_body", False):
                break
        consumed = False

        async def replay():
            nonlocal consumed
            if consumed:
                return await receive()
            consumed = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        return await self.app(scope, replay, send)


app.add_middleware(BodyLimit)


@app.middleware("http")
async def protect(request: Request, call_next):
    path = request.url.path
    correlation = secrets.token_hex(12)
    if path.startswith("/v1/"):
        client = request.client.host if request.client else "unknown"
        now = time.monotonic()
        with lock:
            while requests and requests[0][0] <= now - 60:
                requests.popleft()
            limit = 180 if path == "/v1/agents/measurements" else 75
            if len(requests) >= 1200 or sum(key == client for _, key in requests) >= limit:
                return JSONResponse(
                    {"detail": "Too many requests"},
                    429,
                    headers={
                        "Retry-After": "60",
                        "X-Request-ID": correlation,
                        "Cache-Control": "no-store",
                    },
                )
            requests.append((now, client))
    response = await call_next(request)
    response.headers["X-Request-ID"] = correlation
    response.headers["Cache-Control"] = "no-store"
    return response


def database():
    if engine is None:
        raise HTTPException(503, "Cloud storage is not configured.")
    with Session() as session:
        yield session


def bearer(authorization: Annotated[str | None, Header()] = None):
    if not authorization or not authorization.startswith("Bearer ") or len(authorization) > 8192:
        raise HTTPException(401, "Bearer credential required.")
    return authorization[7:]


def owner(token: Annotated[str, Depends(bearer)]):
    url, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise HTTPException(503, "Account authentication is not configured.")
    try:
        response = httpx.get(
            url.rstrip("/") + "/auth/v1/user",
            headers={"apikey": key, "Authorization": "Bearer " + token},
            timeout=5,
            follow_redirects=False,
        )
    except httpx.HTTPError as error:
        raise HTTPException(503, "Account service is unavailable.") from error
    if response.status_code == 429 or response.status_code >= 500:
        raise HTTPException(503, "Account service is unavailable.")
    if response.status_code != 200:
        raise HTTPException(401, "Invalid or expired account credential.")
    try:
        data = response.json()
        if data.get("is_anonymous"):
            raise HTTPException(403, "A registered account is required.")
        return UUID(data["id"])
    except (KeyError, TypeError, ValueError) as error:
        raise HTTPException(502, "Account service returned an invalid user.") from error


User = Annotated[UUID, Depends(owner)]
Db = Annotated[DatabaseSession, Depends(database)]


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def ready():
    if engine is None:
        return {"status": "ok", "database": "unconfigured"}
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1 FROM speed_tests LIMIT 1"))
    except SQLAlchemyError as error:
        raise HTTPException(503, "Database unavailable or migrations pending.") from error
    return {"status": "ok", "database": "connected"}


@app.post("/v1/diagnostics")
def diagnose(result: Measurement):
    return detective(result)


@app.post("/v1/analytics")
def analytics(data: AnalysisInput):
    return summary(data.results)


@app.post("/v1/forecast")
def predict(data: AnalysisInput):
    return forecast(data.results)


@app.post("/v1/anomalies")
def detect(data: AnalysisInput):
    return anomalies(data.results)


@app.post("/v1/wifi-heatmap")
def wifi(data: HeatmapInput):
    return heatmap(data.points)


@app.post("/v1/isp-audit")
def audit(data: PlanInput):
    report = summary(data.results)
    median = report["median"]
    return {
        **report,
        "downloadPercent": median["download"] / data.downloadPlan * 100,
        "uploadPercent": median["upload"] / data.uploadPlan * 100,
    }


@app.post("/v1/copilot/chat")
def chat(data: CopilotInput):
    result = detective(data.measurement)
    activity = next(item for item in result["activities"] if item["name"] == "Gaming")
    if data.question == "gaming":
        answer = f"The connection rated {activity['score']}/100 against Zyphrate’s gaming targets for this test server."
    elif data.question == "latency":
        answer = f"Idle HTTP round-trip time was {data.measurement.idleMs:.1f} ms. Jitter was {data.measurement.jitterMs:.1f} ms."
    else:
        answer = f"This test measured {data.measurement.downloadMbps:.1f} Mbps down and {data.measurement.uploadMbps:.1f} Mbps up."
    return {
        "answer": answer,
        "resultId": data.measurement.id,
        "findings": result["findings"],
        "basis": "Deterministic analysis of the selected measurement.",
    }


@app.post("/v1/dns-test")
def dns_test(data: DNSInput):
    domain = data.domain.rstrip(".").lower()
    labels = domain.split(".")
    if (
        len(labels) < 2
        or labels[-1] in {"local", "localhost", "internal", "lan", "home", "arpa"}
        or any(not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label) for label in labels)
    ):
        raise HTTPException(422, "Enter a public fully qualified domain name.")
    results = []
    configured = [
        value.strip()
        for value in os.getenv(
            "DNS_RESOLVERS", "https://cloudflare-dns.com/dns-query,https://dns.google/dns-query"
        ).split(",")
        if value.strip()
    ][:4]
    for address in configured:
        resolver = dns.resolver.Resolver(configure=False)
        resolver.timeout = 2.5
        begin = time.monotonic()
        try:
            resolver.nameservers = [address]
            records = resolver.resolve(domain + ".", data.record, lifetime=3.5, search=False)
            results.append(
                {
                    "resolver": address,
                    "ms": round((time.monotonic() - begin) * 1000, 2),
                    "answers": [str(r)[:250] for r in records][:16],
                }
            )
        except dns.exception.DNSException as error:
            results.append({"resolver": address, "ms": None, "error": type(error).__name__})
        except ValueError:
            results.append(
                {"resolver": address, "ms": None, "error": "Invalid operator resolver configuration"}
            )
    return {
        "domain": domain,
        "record": data.record,
        "results": results,
        "location": "Intelligence server. Your device may use a different resolver or network path.",
    }


@app.post("/v1/reports")
def reports(data: AnalysisInput):
    stats = summary(data.results)
    output = BytesIO()
    sheet = canvas.Canvas(output, pagesize=A4)
    sheet.setTitle("Zyphrate connection report")
    sheet.setFont("Helvetica-Bold", 21)
    sheet.drawString(48, 782, "Zyphrate connection report")
    sheet.setFont("Helvetica", 11)
    timestamps = [row.timestamp.astimezone(UTC) for row in data.results]
    lines = [
        f"{min(timestamps):%Y-%m-%d %H:%M} to {max(timestamps):%Y-%m-%d %H:%M} UTC",
        f"Measurements: {stats['count']}",
        f"Median download: {stats['median']['download']:.2f} Mbps",
        f"Median upload: {stats['median']['upload']:.2f} Mbps",
        f"Mean idle HTTP RTT: {stats['average']['idle']:.2f} ms",
        f"Mean jitter: {stats['average']['jitter']:.2f} ms",
        f"Limited-confidence measurements: {sum(row.confidence == 'limited' for row in data.results)}",
        "",
        "Throughput measures the path between the device and test server.",
        "Upload uses acknowledged bytes. HTTP RTT includes protocol overhead.",
        "Packet loss is omitted when unavailable.",
    ]
    for index, line in enumerate(lines):
        sheet.drawString(48, 746 - 18 * index, line)
    sheet.setFont("Helvetica-Bold", 12)
    sheet.drawString(48, 512, "Daily average download / upload (Mbps)")
    scale = max(1, *(max(row["download"], row["upload"]) for row in stats["daily"]))
    for index, row in enumerate(stats["daily"][-10:]):
        y = 481 - 36 * index
        sheet.setFillColorRGB(0.09, 0.12, 0.2)
        sheet.setFont("Helvetica", 9)
        sheet.drawString(48, y, row["day"])
        for offset, key, color in [
            (3, "download", (0.03, 0.44, 0.5)),
            (-7, "upload", (0.35, 0.24, 0.71)),
        ]:
            sheet.setFillColorRGB(*color)
            length = 320 * row[key] / scale
            sheet.rect(135, y + offset, length, 7, fill=1, stroke=0)
            sheet.drawString(139 + length, y + offset, f"{row[key]:.1f}")
    sheet.save()
    return Response(
        output.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="zyphrate-report.pdf"'},
    )


@app.get("/v1/results")
def results(
    user: User,
    db: Db,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
):
    rows = db.scalars(
        select(SpeedTest)
        .where(SpeedTest.owner == user)
        .order_by(SpeedTest.measured_at.desc(), SpeedTest.id)
        .offset(offset)
        .limit(limit)
    ).all()
    return {"results": [row.payload for row in rows], "offset": offset, "limit": limit}


@app.post("/v1/results", status_code=201)
def add_result(result: Measurement, user: User, db: Db):
    payload = result.model_dump(mode="json")
    try:
        db.add(SpeedTest(owner=user, id=result.id, measured_at=result.timestamp, payload=payload))
        db.commit()
    except IntegrityError as error:
        db.rollback()
        existing = db.get(SpeedTest, (user, result.id))
        if existing is None or existing.payload != payload:
            raise HTTPException(409, "Result ID already exists with different data.") from error
    return payload


@app.get("/v1/results/{result_id}")
def one_result(result_id: UUID, user: User, db: Db):
    row = db.get(SpeedTest, (user, result_id))
    if row is None:
        raise HTTPException(404, "Result not found.")
    return row.payload


@app.delete("/v1/results/{result_id}", status_code=204)
def remove_result(result_id: UUID, user: User, db: Db):
    db.execute(delete(SpeedTest).where(SpeedTest.owner == user, SpeedTest.id == result_id))
    db.commit()
    return Response(status_code=204)


def credential_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def check_share_token(token):
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        raise HTTPException(404, "Report link unavailable.")
    return credential_hash(token)


@app.post("/v1/reports/shares", status_code=201)
def share_report(data: Measurement, user: User, db: Db):
    token = secrets.token_urlsafe(32)
    now = datetime.now(UTC)
    expires = now + timedelta(days=7)
    keys = {
        "downloadMbps",
        "uploadMbps",
        "idleMs",
        "jitterMs",
        "downloadLoadedMs",
        "uploadLoadedMs",
        "confidence",
        "mode",
    }
    db.execute(delete(ReportShare).where(ReportShare.expires_at <= now))
    db.add(
        ReportShare(
            owner=user,
            token_hash=credential_hash(token),
            expires_at=expires,
            payload=data.model_dump(mode="json", include=keys),
        )
    )
    db.commit()
    return {"token": token, "expiresAt": expires}


@app.get("/v1/reports/shares/{token}")
def shared_report(token: str, db: Db):
    row = db.scalar(
        select(ReportShare).where(
            ReportShare.token_hash == check_share_token(token),
            ReportShare.expires_at > datetime.now(UTC),
        )
    )
    if row is None:
        raise HTTPException(404, "Report link unavailable.")
    return row.payload


@app.delete("/v1/reports/shares/{token}", status_code=204)
def remove_shared_report(token: str, user: User, db: Db):
    db.execute(
        delete(ReportShare).where(
            ReportShare.token_hash == check_share_token(token), ReportShare.owner == user
        )
    )
    db.commit()
    return Response(status_code=204)


@app.post("/v1/agents/register", status_code=201)
def register_agent(data: DeviceInput, user: User, db: Db):
    token = secrets.token_urlsafe(36)
    row = RegisteredAgent(owner=user, name=data.name, credential_hash=credential_hash(token))
    db.add(row)
    db.commit()
    return {"id": row.id, "token": token, "name": row.name}


@app.get("/v1/agents")
def agents(user: User, db: Db):
    rows = db.scalars(select(RegisteredAgent).where(RegisteredAgent.owner == user).limit(100)).all()
    return [
        {"id": row.id, "name": row.name, "created": row.created_at, "lastSeen": row.last_seen}
        for row in rows
    ]


@app.delete("/v1/agents/{agent_id}", status_code=204)
def revoke_agent(agent_id: UUID, user: User, db: Db):
    db.execute(
        delete(RegisteredAgent).where(RegisteredAgent.owner == user, RegisteredAgent.id == agent_id)
    )
    db.commit()
    return Response(status_code=204)


@app.post("/v1/agents/measurements", status_code=201)
def submit_probe(data: ProbeInput, token: Annotated[str, Depends(bearer)], db: Db):
    row = db.scalar(
        select(RegisteredAgent)
        .where(RegisteredAgent.credential_hash == credential_hash(token))
        .with_for_update()
    )
    if row is None:
        raise HTTPException(401, "Invalid device credential.")
    now = datetime.now(UTC)
    if not now - timedelta(days=30) <= data.timestamp <= now + timedelta(minutes=5):
        raise HTTPException(422, "Device timestamp is outside the accepted window.")
    existing = db.get(MonitoringSample, (row.id, data.timestamp))
    payload = data.model_dump(mode="json")
    if existing is None:
        db.add(MonitoringSample(agent_id=row.id, measured_at=data.timestamp, payload=payload))
    elif existing.payload != payload:
        raise HTTPException(409, "A different sample already exists at this timestamp.")
    row.last_seen = now
    db.commit()
    return {"accepted": True}


@app.get("/v1/monitoring")
def monitoring(user: User, db: Db):
    rows = db.execute(
        select(MonitoringSample, RegisteredAgent.name)
        .join(RegisteredAgent)
        .where(RegisteredAgent.owner == user)
        .order_by(MonitoringSample.measured_at.desc())
        .limit(300)
    ).all()
    return [{"agent": name, "agentId": row.agent_id, **row.payload} for row, name in rows]


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv("WEB_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    ],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)
