"""Offline noncommercial research on published RIPE Atlas ICMP summaries."""

import argparse
import json
from collections import defaultdict
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from statistics import median

import httpx
import numpy as np
from sklearn.ensemble import IsolationForest, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

SOURCE = "https://atlas.ripe.net/api/v2/measurements/1001/results/"
PROBE = 10001


def midnight(day):
    return int(datetime.combine(day, time(), tzinfo=UTC).timestamp())


def ingest(start, stop):
    daily = defaultdict(list)
    invalid = 0
    with httpx.Client(timeout=60) as client:
        for offset in range(0, (stop - start).days, 7):
            begin = start + timedelta(days=offset)
            end = min(stop, begin + timedelta(days=7))
            response = client.get(
                SOURCE,
                params={
                    "probe_ids": PROBE,
                    "public_only": "true",
                    "start": midnight(begin),
                    "stop": midnight(end),
                },
            )
            response.raise_for_status()
            for row in response.json():
                value = row.get("avg")
                if (
                    not isinstance(value, (float, int))
                    or not np.isfinite(value)
                    or value < 0
                    or not row.get("rcvd")
                ):
                    invalid += 1
                    continue
                day = datetime.fromtimestamp(row["timestamp"], UTC).date()
                if begin <= day < end:
                    daily[day].append(value)
    return daily, invalid


def features(values, index):
    return [*values[index - 7 : index], float(np.mean(values[index - 7 : index]))]


def evaluate(days, values):
    split = len(values) * 2 // 3
    if split < 20 or len(values) - split < 8:
        raise ValueError("Need at least 30 consecutive days with observations.")
    for a, b in zip(days, days[1:], strict=False):
        if b - a != timedelta(days=1):
            raise ValueError("Daily series contains gaps. Select a consecutive interval.")
    train_x = [features(values, i) for i in range(7, split)]
    train_y = values[7:split]
    forest = RandomForestRegressor(n_estimators=96, max_depth=4, min_samples_leaf=3, random_state=17)
    forest.fit(train_x, train_y)

    window = list(range(split, len(values)))
    predictions = {
        "persistence": [values[i - 1] for i in window],
        "week_ago": [values[i - 7] for i in window],
        "seven_day_median": [median(values[i - 7 : i]) for i in window],
        "random_forest": forest.predict([features(values, i) for i in window]),
    }
    # Residual intervals are calibrated inside the training window using the persistence baseline.
    train_residuals = values[1:split] - values[: split - 1]
    low, high = np.quantile(train_residuals, [0.1, 0.9])
    actual = values[split:]
    metrics = {
        name: {
            "mae_ms": float(mean_absolute_error(actual, estimate)),
            "rmse_ms": float(root_mean_squared_error(actual, estimate)),
            "median_absolute_error_ms": float(np.median(np.abs(actual - np.asarray(estimate)))),
        }
        for name, estimate in predictions.items()
    }
    baseline = np.array(predictions["persistence"])
    model = IsolationForest(n_estimators=96, contamination=0.05, random_state=17)
    model.fit(values[:split].reshape(-1, 1))
    return {
        "train_days": split,
        "test_days": len(actual),
        "holdout_starts": str(days[split]),
        "models": metrics,
        "persistence_interval_test_coverage": float(
            np.mean((actual >= baseline + low) & (actual <= baseline + high))
        ),
        "isolation_forest_flagged_days": int(np.sum(model.predict(actual.reshape(-1, 1)) < 0)),
        "mean_train_ms": float(np.mean(values[:split])),
        "mean_holdout_ms": float(np.mean(actual)),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--start", type=date.fromisoformat, default=date(2026, 7, 1))
    parser.add_argument("--stop", type=date.fromisoformat, default=date(2026, 8, 18))
    parser.add_argument("--output", type=Path, default=Path("docs/results/atlas-latency.json"))
    args = parser.parse_args()
    if not 30 <= (args.stop - args.start).days <= 120:
        parser.error("Use an interval between 30 and 120 days.")
    daily, invalid = ingest(args.start, args.stop)
    days = sorted(daily)
    values = np.array([median(daily[day]) for day in days])
    result = {
        "source": SOURCE,
        "probe": PROBE,
        "measurement": "Public RIPE Atlas ICMP ping",
        "start": str(args.start),
        "stop_exclusive": str(args.stop),
        "valid_observations": sum(map(len, daily.values())),
        "invalid_observations": invalid,
        "daily_observations": len(days),
        **evaluate(days, values),
        "scope": "Offline research on an ICMP path. Results do not validate browser HTTP RTT or throughput forecasts.",
    }
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
