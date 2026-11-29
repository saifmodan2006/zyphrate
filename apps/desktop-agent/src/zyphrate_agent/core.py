import hashlib
import ipaddress
import json
import os
import sqlite3
import time
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from itertools import pairwise
from pathlib import Path
from statistics import mean, median
from urllib.parse import urlsplit

import dns.resolver
import httpx
import psutil

DEFAULT_SERVER = "http://localhost:8080"
MIB = 1_048_576


def checked_url(value, allow_lan_http=False):
    url = urlsplit(value)
    if (
        url.scheme not in {"http", "https"}
        or not url.hostname
        or url.username
        or url.password
        or url.query
        or url.fragment
        or url.path not in ("", "/")
    ):
        raise ValueError("Provide a measurement origin without a path or credentials.")
    try:
        local = ipaddress.ip_address(url.hostname).is_loopback
    except ValueError:
        local = url.hostname == "localhost"
    if url.scheme == "http" and not (local or allow_lan_http):
        raise ValueError("Use HTTPS for remote origins.")
    return value.rstrip("/")


def timestamp():
    return datetime.now(UTC).isoformat()


@contextmanager
def database():
    path = Path(
        os.getenv("ZYPHRATE_AGENT_DB", Path.home() / ".zyphrate" / "agent.sqlite3")
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    try:
        db.execute("BEGIN IMMEDIATE")
        db.execute(
            "CREATE TABLE IF NOT EXISTS samples (created TEXT PRIMARY KEY, kind TEXT, body TEXT, sent INTEGER, scope TEXT)"
        )
        if not any(
            row[1] == "scope" for row in db.execute("PRAGMA table_info(samples)")
        ):
            db.execute("ALTER TABLE samples ADD COLUMN scope TEXT")
        db.commit()
        yield db
    finally:
        db.close()


def scope_for(api, token):
    return hashlib.sha256(f"{api}\n{token}".encode()).hexdigest()


def store(db, body, kind, scope=None):
    db.execute(
        "INSERT INTO samples (created,kind,body,sent,scope) VALUES (?,?,?,?,?)",
        (body["timestamp"], kind, json.dumps(body), int(scope is None), scope),
    )
    cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
    db.execute("DELETE FROM samples WHERE created < ?", (cutoff,))
    db.commit()


def probe(client, base):
    started = time.perf_counter()
    try:
        response = client.get(base + "/v1/ping", timeout=3)
        response.raise_for_status()
        reachable = response.status_code == 204
        latency = (time.perf_counter() - started) * 1000 if reachable else None
    except httpx.HTTPError:
        latency, reachable = None, False
    return {"timestamp": timestamp(), "latencyMs": latency, "available": reachable}


def intervals(client, base, count):
    values = [probe(client, base) for _ in range(count)]
    received = [item["latencyMs"] for item in values if item["available"]]
    return {
        "received": len(received),
        "requests": len(values),
        "medianMs": median(received) if received else None,
        "samples": values,
        "measurement": "HTTP round trip",
    }


def speed(client, base, budget):
    total = budget * MIB
    session = client.post(base + "/v1/test-sessions", json={"budgetBytes": total})
    session.raise_for_status()
    token = session.json()["token"]
    headers = {"Authorization": "Bearer " + token}
    idle = intervals(client, base, 6)
    if idle["received"] < 5:
        raise ValueError("Too few successful idle HTTP RTT probes.")
    warm = min(MIB, total // 16)
    target = (total - warm * 2) // 2
    payload = os.urandom(min(8 * MIB, target))

    def transfer(direction, size):
        url = f"{base}/v1/{direction}?bytes={size}"
        if direction == "download":
            with client.stream("GET", url, headers=headers) as response:
                response.raise_for_status()
                got = sum(len(chunk) for chunk in response.iter_raw())
        else:
            response = client.post(
                url,
                headers={**headers, "Content-Type": "application/octet-stream"},
                content=payload[:size],
            )
            response.raise_for_status()
            got = response.json()["acceptedBytes"]
        if got != size:
            raise ValueError(
                f"{direction.capitalize()} stopped before confirming all bytes."
            )
        return got

    rate, counts, durations = {}, {}, {}
    for direction in ("download", "upload"):
        transfer(direction, warm)
        begin = time.perf_counter()
        size = min(len(payload), target)
        count = 0
        while count < target and time.perf_counter() - begin < 12:
            count += transfer(direction, min(size, target - count))
        seconds = time.perf_counter() - begin
        durations[direction] = seconds
        rate[direction] = count * 8 / (max(seconds, 0.001) * 1_000_000)
        counts[direction] = count
    samples = [item["latencyMs"] for item in idle["samples"] if item["available"]]
    return {
        "timestamp": timestamp(),
        "downloadMbps": rate["download"],
        "uploadMbps": rate["upload"],
        "idleMs": idle["medianMs"],
        "jitterMs": mean(abs(a - b) for a, b in pairwise(samples)),
        "packetLossPercent": None,
        "downloadBytes": counts["download"],
        "uploadBytes": counts["upload"],
        "confidence": "limited" if min(durations.values()) < 2 else "standard",
        "method": "Single-stream HTTP transfers. Upload bytes are server-confirmed. Loaded RTT is unavailable.",
    }


def dns_query(domain, record):
    resolver = dns.resolver.Resolver()
    begin = time.perf_counter()
    answers = resolver.resolve(domain, record, lifetime=5, search=False)
    return {
        "resolver": [str(item) for item in resolver.nameservers],
        "elapsedMs": (time.perf_counter() - begin) * 1000,
        "answers": [str(item) for item in answers][:50],
    }


def interfaces():
    stats = psutil.net_if_stats()
    return [
        {
            "interface": name,
            "up": info.isup if info else None,
            "linkMbps": info.speed if info and info.speed > 0 else None,
            "addresses": [
                item.address
                for item in addresses
                if item.family.name in {"AF_INET", "AF_INET6"}
            ],
        }
        for name, addresses in psutil.net_if_addrs().items()
        for info in [stats.get(name)]
    ]


def sync_probes(client, db, api, token):
    for created, body in db.execute(
        "SELECT created,body FROM samples WHERE kind='probe' AND sent=0 AND scope=? ORDER BY created LIMIT 20",
        (scope_for(api, token),),
    ).fetchall():
        try:
            response = client.post(
                api + "/v1/agents/measurements",
                json=json.loads(body),
                headers={"Authorization": "Bearer " + token},
            )
            response.raise_for_status()
        except httpx.HTTPError:
            return "Sync deferred. Check the connection and device credential."
        db.execute("UPDATE samples SET sent=1 WHERE created=?", (created,))
        db.commit()
    return None


def new_client():
    return httpx.Client(
        timeout=15,
        follow_redirects=False,
        trust_env=False,
        headers={"Accept-Encoding": "identity"},
    )
