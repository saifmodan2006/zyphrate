from collections import defaultdict
from datetime import UTC, timedelta
from itertools import pairwise
from statistics import mean, median

import numpy as np
from scipy.spatial import Delaunay, QhullError
from sklearn.ensemble import IsolationForest
from sklearn.metrics import mean_absolute_error

from .schemas import HeatPoint, Measurement

WEIGHTS = (20, 15, 20, 15, 15, 15)
VERSION = "zqi-v1"


def lower_is_better(value, full, zero):
    return max(0, min(1, (zero - value) / (zero - full)))


def zqi(result: Measurement):
    increases = [
        max(0, value - result.idleMs)
        for value in (result.downloadLoadedMs, result.uploadLoadedMs)
        if value is not None
    ]
    values = (
        min(1, result.downloadMbps / 100),
        min(1, result.uploadMbps / 25),
        lower_is_better(result.idleMs, 15, 200),
        lower_is_better(result.jitterMs, 2, 45),
        None if result.packetLossPercent is None else lower_is_better(result.packetLossPercent, 0, 8),
        lower_is_better(max(increases), 5, 200) if len(increases) == 2 else None,
    )
    available = [
        (value, weight) for value, weight in zip(values, WEIGHTS, strict=True) if value is not None
    ]
    completeness = sum(weight for _, weight in available)
    score = round(100 * sum(value * weight for value, weight in available) / completeness)
    classification = (
        "Excellent" if score >= 90 else "Good" if score >= 75 else "Fair" if score >= 50 else "Poor"
    )
    return {
        "version": VERSION,
        "score": score,
        "classification": classification,
        "completeness": completeness,
    }


ACTIVITIES = {
    "SD streaming": (3, 0, None, None),
    "HD streaming": (5, 0, None, None),
    "Full HD streaming": (10, 0, None, None),
    "4K streaming": (25, 0, None, None),
    "Video calls": (5, 4, 150, 30),
    "Gaming": (10, 3, 85, 25),
    "Competitive gaming": (15, 5, 45, 12),
    "Remote work": (10, 5, 130, 30),
    "Large downloads": (50, 0, None, None),
    "Cloud backups": (0, 15, None, None),
}


def activities(result: Measurement):
    ratings = []
    for name, (down, up, latency, jitter) in ACTIVITIES.items():
        checks = [(min(1, result.downloadMbps / down), f"{down} Mbps download")] if down else []
        if up:
            checks.append((min(1, result.uploadMbps / up), f"{up} Mbps upload"))
        if latency is not None:
            checks.append((min(1, latency / max(1, result.idleMs)), f"HTTP RTT under {latency} ms"))
        if jitter is not None:
            checks.append((min(1, jitter / max(1, result.jitterMs)), f"jitter under {jitter} ms"))
        ratings.append(
            {
                "name": name,
                "score": round(100 * min(value for value, _ in checks)),
                "criteria": [text for _, text in checks],
            }
        )
    return ratings


def detective(result: Measurement):
    findings = []
    increases = {
        direction: value - result.idleMs
        for direction, value in (
            ("download", result.downloadLoadedMs),
            ("upload", result.uploadLoadedMs),
        )
        if value is not None
    }
    if increases and max(increases.values()) >= 35:
        direction = max(increases, key=lambda key: increases[key])
        findings.append(
            {
                "title": "Possible queueing under load",
                "evidence": f"HTTP RTT rose {increases[direction]:.1f} ms during {direction}.",
                "confidence": "moderate",
                "alternatives": "Concurrent device traffic or server congestion.",
                "followUp": "Repeat on Ethernet with other transfers paused. Compare the loaded latency.",
            }
        )
    if result.jitterMs >= 18:
        findings.append(
            {
                "title": "Variable idle response times",
                "evidence": f"Mean successive RTT change was {result.jitterMs:.1f} ms.",
                "confidence": "moderate",
                "alternatives": "WiFi interference, scheduling delays or a busy remote node.",
                "followUp": "Repeat against a second configured node and compare jitter.",
            }
        )
    if result.uploadMbps < 4:
        findings.append(
            {
                "title": "Low measured upload throughput",
                "evidence": f"Server-confirmed upload was {result.uploadMbps:.1f} Mbps.",
                "confidence": "limited" if result.confidence == "limited" else "moderate",
                "alternatives": "A plan with low upstream capacity, a competing upload or a short test.",
                "followUp": "Repeat a Standard test with background uploads paused.",
            }
        )
    stages = [
        {"name": name, "status": status}
        for name, status in [
            ("Device", "Insufficient evidence"),
            ("WiFi / Ethernet", "Not tested"),
            ("Router", "Not tested"),
            ("DNS", "Not tested"),
            ("ISP path", "Insufficient evidence"),
            ("Remote server", "Reached"),
        ]
    ]
    return {
        "quality": zqi(result),
        "findings": findings,
        "stages": stages,
        "activities": activities(result),
    }


def series(results):
    return sorted(
        {result.id: result for result in results}.values(), key=lambda result: result.timestamp
    )


def summary(results):
    ordered = series(results)
    by_day = defaultdict(list)
    by_hour = defaultdict(list)
    for row in ordered:
        timestamp = row.timestamp.astimezone(UTC)
        by_day[timestamp.date().isoformat()].append(row)
        by_hour[timestamp.hour].append(row)

    def averages(rows):
        return {
            "count": len(rows),
            "download": mean(r.downloadMbps for r in rows),
            "upload": mean(r.uploadMbps for r in rows),
            "idle": mean(r.idleMs for r in rows),
            "jitter": mean(r.jitterMs for r in rows),
        }

    return {
        "count": len(ordered),
        "average": averages(ordered),
        "median": {
            "download": median(r.downloadMbps for r in ordered),
            "upload": median(r.uploadMbps for r in ordered),
        },
        "daily": [{"day": key, **averages(rows)} for key, rows in sorted(by_day.items())],
        "hoursUtc": [{"hour": key, **averages(rows)} for key, rows in sorted(by_hour.items())],
    }


def cohort(results):
    eligible = [row for row in series(results) if row.confidence == "standard"]
    if eligible:
        station = eligible[-1].serverId
        return [row for row in eligible if row.serverId == station]
    return []


def forecast(results):
    by_day = defaultdict(list)
    for row in cohort(results):
        by_day[row.timestamp.astimezone(UTC).date()].append(row)
    days = sorted(by_day)
    start = 0
    for index, (left, right) in enumerate(pairwise(days), start=1):
        if right - left != timedelta(days=1):
            start = index
    days = days[start:]
    if len(days) < 24:
        return {
            "status": "insufficient",
            "detail": "Save standard-confidence tests from the same server on at least 24 consecutive UTC days.",
            "eligibleDays": len(days),
        }
    forecasts = {}
    for label in ("downloadMbps", "idleMs"):
        values = np.array([median(getattr(row, label) for row in by_day[day]) for day in days])
        split = max(12, len(values) - max(8, len(values) // 4))
        alpha = 0.35
        smooth = float(values[0])
        previous, candidate = [], []
        for index in range(1, len(values)):
            if index >= split:
                previous.append(float(values[index - 1]))
                candidate.append(smooth)
            smooth = alpha * float(values[index]) + (1 - alpha) * smooth
        actual = values[split:]
        errors = {
            "persistence": float(mean_absolute_error(actual, previous)),
            "smoothing": float(mean_absolute_error(actual, candidate)),
        }
        model = min(errors, key=lambda name: errors[name])
        predictions = previous if model == "persistence" else candidate
        residuals = actual - np.array(predictions)
        predicted = float(values[-1]) if model == "persistence" else smooth
        low, high = np.quantile(residuals, [0.10, 0.90])
        forecasts[label] = {
            "value": predicted,
            "low": max(0.0, predicted + min(0.0, float(low))),
            "high": predicted + max(0.0, float(high)),
            "model": model,
            "backtestMAE": errors,
            "backtestDays": len(actual),
        }
    return {
        "status": "ready",
        "dateUtc": str(days[-1] + timedelta(days=1)),
        "metrics": forecasts,
        "detail": "One day after the most recent sample. Ranges use observed backtest residuals and can be unstable on small samples.",
    }


def anomalies(results):
    rows = cohort(results)
    if len(rows) < 30:
        return {
            "status": "insufficient",
            "detail": "At least 30 standard-confidence results from the same measurement node are required.",
            "alerts": [],
        }
    matrix = np.array([[row.downloadMbps, row.uploadMbps, row.idleMs, row.jitterMs] for row in rows])
    split = len(rows) - max(5, len(rows) // 5)
    model = IsolationForest(n_estimators=96, contamination=0.05, random_state=17, n_jobs=1)
    model.fit(matrix[:split])
    observations = matrix[split:]
    return {
        "status": "ready",
        "trainCount": split,
        "evaluatedCount": len(observations),
        "alerts": [
            {"id": row.id, "timestamp": row.timestamp, "decision": float(score)}
            for row, score in zip(rows[split:], model.decision_function(observations), strict=True)
            if score < 0
        ],
        "detail": "Unusual observations relative to earlier tests. No cause or labeled accuracy is inferred.",
    }


def heatmap(points: list[HeatPoint]):
    unique = defaultdict(list)
    for point in points:
        unique[(point.x, point.y)].append(point.signal)
    locations = np.array(list(unique.keys()))
    try:
        hull = Delaunay(locations)
    except (QhullError, ValueError):
        return {"cells": [], "detail": "Collect at least three distinct, non-collinear samples."}
    signal = np.array([median(values) for values in unique.values()])
    cells = []
    for y in range(2, 100, 4):
        for x in range(2, 100, 4):
            if hull.find_simplex([x, y]) < 0:
                continue
            distance = np.linalg.norm(locations - [x, y], axis=1)
            weights = 1 / np.maximum(0.01, distance) ** 2
            cells.append(
                {"x": x, "y": y, "estimate": round(float(np.average(signal, weights=weights)), 1)}
            )
    return {
        "cells": cells,
        "detail": "Inverse-distance estimates inside the sampled area. Dots indicate measured values.",
    }
