# Measurement method

## What a speed test means

A test measures the connection from the client to one configured Go server. The browser worker checks readiness, compares HTTP response times, requests a session and transfers data directly. Each direction uses a warm-up transfer followed by parallel bounded transfers. Payloads are random binary bytes. Download counts the bytes accepted by the response stream. Upload includes bytes acknowledged by the server. The transfer phase converts bytes to decimal Mbps using a monotonic clock. A result records observed rates and confidence. Budget figures use binary MiB.

HTTP round-trip probes include browser, protocol, endpoint and scheduling overhead. Idle latency uses the median. Jitter is the mean absolute difference between successive idle probes. The loaded values require at least two successful probes for the respective directional phase. A positive loaded-minus-idle difference can indicate queueing and has several possible causes. Packet loss is unavailable in the current HTTP engine. The service disables caching and does not compress test traffic.

A browser test is interrupted when the document is hidden or the user cancels. A failed transfer is discarded. When a timed transfer ends, download can include bytes already read, while upload excludes requests that lacked a final acknowledgement. Short phases and insufficient loaded probes reduce confidence. Local testing measures the host path, including virtualization or loopback where applicable.

## Profiles

| Profile | Payload limit | Target directional measurement time | Concurrent streams |
| --- | ---: | ---: | ---: |
| Quick | 24 MiB | 3 s | 2 |
| Standard | 120 MiB | 10 s | 3 |
| Expert | 256 MiB | 18 s | 3 |
| Data Saver | 2–32 MiB, 8 MiB default | 4 s | 1 |

A byte cap can end a phase before its target duration. Transfers are subject to endpoint, request and client timeouts. Expert mode asks for confirmation.

## Zyphrate Quality Index

ZQI v1 weights download 20%, upload 15%, idle latency 20%, jitter 15%, packet loss 15% and loaded latency 15%. Throughput caps at 100 Mbps download and 25 Mbps upload for scoring. The latency and jitter linear ranges are 15–200 ms and 2–45 ms. Packet-loss scoring spans 0–8%. Loaded latency uses the maximum nonnegative increase over idle across both directions, scored across 5–200 ms. Unavailable components are omitted and available weights are renormalized. Completeness is the weight that could be scored. These are provisional rules, and activity targets are local planning criteria.

## Reproduce a throughput check

```sh
docker build -t zyphrate-benchmark -f tests/benchmarks/Dockerfile .
docker run --rm --network zyphrate_default zyphrate-benchmark --server-host speed
```

The benchmark runs genuine TCP transfers against the Go service. A local TCP relay paces aggregate bytes in both directions across all SDK connections. The configured cap is a test condition, and actual application throughput includes relay, HTTP and acknowledgement costs. The JSON evidence records rates, elapsed times, counted bytes, RTTs, confidence and explicit errors. WAN accuracy, loaded latency on physical links, controlled packet loss behavior and sustained high-volume capacity require additional benchmark infrastructure.
