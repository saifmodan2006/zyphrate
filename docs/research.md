# Python research and inference

The production Python service uses deterministic diagnostics and versioned score normalization. Personalized forecasts compare persistence and exponential smoothing on time-ordered daily medians using standard-confidence observations from the same node. Forecasts require at least 24 consecutive days ending on the latest eligible observation. Anomaly detection fits an Isolation Forest on earlier measurements and flags later observations, with 30 same-node measurements required. The dashboard requests analysis through an explicit user action.

## Public research case study

`research/atlas_latency.py` and `research/latency.ipynb` retrieve published RIPE Atlas ICMP results for measurement 1001 and public probe 10001. The research keeps daily UTC medians and removes failed or nonfinite records. Raw records, including network identifiers, are excluded from the repository. The checked-in result is an aggregate evaluation.

The final chronological third is held out. Persistence, a seven-day lag, a rolling median and a small Random Forest use prior observations only. The experiment reports MAE, RMSE, median absolute error and empirical interval coverage. Isolation Forest output is an unlabelled anomaly count. A difference in mean between train and holdout windows describes drift for this sample.

Run after installing the intelligence environment:

```sh
uv run --project services/intelligence-api python research/atlas_latency.py
```

The case study evaluates one public ICMP path for noncommercial research. It does not establish accuracy for browser HTTP latency, throughput, other probes or real users’ personalized forecasts. Raw-data and commercial-use conditions are governed by RIPE Atlas. [Public results endpoint documentation](https://atlas.ripe.net/docs/apis/rest-api-reference/measurements/measurements_results/) · [RIPE Atlas service terms](https://www.ripe.net/about-us/legal/ripe-atlas-service-terms-and-conditions/)
