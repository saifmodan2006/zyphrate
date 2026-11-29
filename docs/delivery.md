# Zyphrate engineering delivery

## Implemented

| Area | Delivered |
| --- | --- |
| Web | Responsive public speed test, dashboard, history, charts, comparison, diagnostic and privacy tools, PWA offline shell, reports, documentation and educational guides |
| Measurement | Go HTTP streaming and acknowledged uploads, direct browser worker, adaptive chunks, automatic and manual node selection, four profiles, cancellation, quotas, timing, diagnostics inputs and local history |
| Intelligence | FastAPI, ZQI, deterministic Connection Detective and Copilot, activity suitability, ISP comparison, forecasting, Isolation Forest, DNS benchmarking, spatial heatmap estimates and PDF reports |
| Accounts and storage | PostgreSQL with Alembic, optional Supabase Auth and RLS, owner-scoped results, seven-day revocable summary links and scoped device ingestion |
| Platforms | Python CLI and Qt desktop source, SQLite monitoring queue, headless node image and Expo Android/iOS source with shared measurement SDK |
| Operations | Docker builds, Caddy configuration example, Prometheus metrics, CI and release configuration, Apache 2.0 license and original brand assets |

The core uses a small number of deployable services. Web Worker timings run independently of rendering and Python. Local storage is the guest default. The UI uses native accessible controls and a semantic stylesheet with Tailwind and Geist. The service uses NumPy, SciPy and scikit-learn for the computations shipped here.

## Throughput experiments

Each row below is one isolated TCP relay run on the Docker network with the real Go service. The SDK uses HTTP and the relay enforces a configured aggregate cap in each direction. Values are payload Mbps.

| Cap | Download | Upload | Confidence at measurement |
| ---: | ---: | ---: | --- |
| 10 | 9.96 | 9.73 | Limited |
| 25 | 24.94 | 24.29 | Limited |
| 50 | 49.97 | 49.91 | Limited |
| 100 | 99.96 | 99.83 | Standard |
| 250 | 249.93 | 247.75 | Limited |
| 500 | 499.72 | 495.45 | Standard |

Maximum observed error against the configured cap was 2.82%. The results cover six single-run conditions and provide limited evidence about repeatability. The first run used a Windows-host relay with concurrent compilation and substantially lower rates. Its 250 Mbps condition observed 48.25 down and 42.88 up. An active-window Docker snapshot recorded Go at 28.01% CPU and 40.71 MiB memory during that host experiment. These are point observations. The isolated run used an updated pacer that tolerates short scheduler delays. RTT and loaded probe results are available in the raw evidence. [Isolated results](results/paced-throughput-docker.json) · [Initial host run](results/paced-throughput.json)

The confidence labels in the table reflect the experiment’s SDK build. The final upload confidence check requires actual unacknowledged payload at the phase deadline, so a deadline firing immediately after the last acknowledgement no longer reduces confidence.

## Offline model evaluation

The case study used 17,278 valid observations across 48 UTC days from one public RIPE Atlas path. There were 32 training days and 16 chronological holdout days. One-day persistence achieved the lowest holdout MAE at 0.079 ms. The rolling median reached 0.261 ms, the fixed random forest 0.713 ms and the weekly lag 1.153 ms. The persistence interval covered 15 of 16 holdout observations. Isolation Forest flagged zero holdout days. This evaluates a single ICMP path and has no labeled anomaly ground truth. [Research methodology](research.md) · [Aggregate results](results/atlas-latency.json)

## Verification and deployment

The project runs locally with Docker Compose and has a public Render preview backed by Supabase. Follow the [setup instructions](../README.md) to reproduce the local stack. The [self-hosting guide](self-hosting.md) covers TLS, environment settings, database migration and the device workflow. [Public preview and hosted verification](public-preview.md)

| Check | Observed result |
| --- | --- |
| Go 1.26.11 | Four tests passed over real local sockets. Vet, formatting and the race check passed. |
| FastAPI and PostgreSQL | Seven tests passed against the migrated PostgreSQL stack. Separate SQL assertions checked read and write isolation with emulated Auth identities. |
| Web and SDK | Type checking and linting passed. Three Vitest checks and seven Playwright cases passed against the production Compose build. The suite covered genuine transfers, cancellation, persistence, Expert confirmation, offline behavior and keyboard navigation. |
| Responsive and accessibility | Chromium was checked at 360, 768, 1024 and 1440 px. Automated axe checks found zero homepage violations under the tested WCAG 2.2 AA tags in dark and light themes. |
| Desktop and node | Two CLI data and configuration tests passed. The CLI completed a real download and acknowledged upload, the Windows Qt app rendered and loaded interface information offscreen, and the Linux node completed an actual HTTP probe. |
| Mobile | Expo dependency verification, strict TypeScript and Android and iOS JavaScript exports passed. Native installers and device runtime are pending. |
| DNS | The running API resolved a public test hostname through both configured DNS-over-HTTPS endpoints. |
| Docker | Web, Go, FastAPI, PostgreSQL and the one-shot Alembic migration ran locally. The optional Linux node image built and started for a one-probe smoke test. |

Local Chromium evidence includes a cold navigation per viewport with Largest Contentful Paint and Cumulative Layout Shift. Field vitals, interaction latency and sustained-load metrics need additional measurements. [Lab measurements](results/web-lab.json)

[Desktop homepage](screenshots/landing.png) · [Speed-test workspace](screenshots/speed-test.png) · [Mobile browser capture](screenshots/mobile.png) · [Saved real measurement](screenshots/measurement-result.png)

The initial dependency audit found a high-severity transitive advisory and two moderate advisories. Compatible patched versions were selected and the final production pnpm audit reported zero known vulnerabilities. The [security model](../SECURITY.md) documents bounded transfer admission, account isolation and production controls.

## Remaining work

- Password sign-in, cloud history sync and RLS isolation passed with live Supabase accounts. Public email confirmations require a custom SMTP sender on the preview project.
- The project has source and local validation for core platform workflows. Native device tests, signed mobile and desktop releases, native WiFi and gateway telemetry, and Raspberry Pi hardware validation remain pending.
- UDP or WebRTC packet-loss measurement, QUIC benchmarking, multiple live regions and WAN traffic-shaping tests remain pending.
- The implemented analytics, diagnostics and reporting cover the core workflow. Advanced chart families, multiple report templates, persistent survey projects, scheduled bandwidth on the monitoring node, and outbound notification integrations remain pending.
- The deployed-model workflow uses chronological evaluation and eligibility thresholds. Production model registration, drift observability and evaluation on diverse opt-in user histories require additional data and operations work.
- Full cross-browser and assistive-technology review, performance soak tests, a public security review, hosted CI execution and trademark clearance remain pending. [Branding notes](branding.md)
