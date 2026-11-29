# Zyphrate

**Beyond Speed. Into Intelligence.**

Zyphrate measures the connection between your device and a configured test node. Start a guest test, compare local history, investigate latency under load, or run a lightweight monitor from a desktop or always-on device.

[Open the public preview](https://zyphrate-saif.onrender.com/) to run a guest test against the Singapore node.

![The Zyphrate speed-test workspace running locally](docs/screenshots/speed-test.png)

## Quick start

Install Docker and Docker Compose. Copy `.env.example` to `.env`, then replace `POSTGRES_PASSWORD` with a strong URL-safe password for this installation.

```sh
docker compose up -d --build --wait
docker compose ps -a
```

Open [Zyphrate on localhost](http://localhost:3000). The test node is on port 8080 and the intelligence service is on port 8000. The migration service should exit successfully. The readiness checks below verify the node and database-backed API.

```sh
curl -f http://localhost:8080/ready
curl -f http://localhost:8000/ready
```

Guest testing needs only the frontend and the Go node. A local test exercises the path to your local instance. To measure through your internet connection, use a geographically suitable remote node that you operate or are authorized to use, and set its URL in `NEXT_PUBLIC_MEASUREMENT_SERVERS`.

## Architecture

```mermaid
flowchart LR
  Browser["Web client and measurement worker"] -->|Direct bounded HTTP transfers| Go["Go measurement node"]
  Mobile["Expo app"] -->|Direct transfers| Go
  Agent["Desktop CLI and edge node"] -->|Connectivity probes| Go
  Browser -->|Explicit analysis and cloud sync| API["FastAPI intelligence service"]
  Agent -->|Authorized device samples| API
  API --> Postgres[("PostgreSQL")]
  Browser --> Local[("IndexedDB")]
  Agent --> Sqlite[("SQLite")]
  Browser -->|Optional account login| Auth["Supabase Auth"]
  API -->|Account identity validation| Auth
```

| Module | Purpose |
| --- | --- |
| `apps/web` | Next.js guest and account workflows, charts, local history, PWA and diagnostics |
| `packages/speedtest-sdk` | TypeScript test state machine, server selection and bounded streamed transfers |
| `services/speed-engine` | Go test sessions, download streams, acknowledged uploads, probes and metrics |
| `services/intelligence-api` | FastAPI, SQLAlchemy, ZQI, diagnostics, statistical analysis, model evaluation, reports and device ingestion |
| `apps/desktop-agent` | Python CLI, PySide6 desktop app, SQLite and the headless node image |
| `apps/mobile` | Expo and React Native app with test profiles, cancellation, local history and sharing |
| `research` | Reproducible offline research using public latency measurements |

## Development

Use Node 24, pnpm 10.30.3, Go 1.26.11, Python 3.12 and uv. From the workspace root:

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
```

Start the Go and Python services through Compose, or execute `go run .` in `services/speed-engine` and `uv run uvicorn app.main:app --port 8000` in `services/intelligence-api`. Set `DATABASE_URL` and run `uv run alembic upgrade head` there to use a database outside Compose. The API can serve stateless diagnostics without PostgreSQL. Run Go checks with `go test -race ./...` and `go vet ./...`. In each Python project, use `uv sync --locked`, `uv run ruff check .` and `uv run pytest -q`.

For browser integration, start the full local stack, run `pnpm --filter @zyphrate/web exec playwright install chromium`, then `pnpm --filter @zyphrate/web e2e`. The suite contacts the actual Go and Python services.

## Documentation

- [Self-hosting, private accounts and platform setup](docs/self-hosting.md)
- [Public preview deployment and verification](docs/public-preview.md)
- [Measurement, scoring and network benchmark methods](docs/measurement.md)
- [Python research, evaluation and data limitations](docs/research.md)
- [Measurement REST contract](docs/speed-api.openapi.yml) and [local intelligence OpenAPI](http://localhost:8000/docs)
- [Engineering delivery and verification](docs/delivery.md)
- [Security model](SECURITY.md), [contributing](CONTRIBUTING.md), [license](LICENSE) and [dependency notices](docs/dependency-licenses.md)

## Platform boundaries

The browser reports HTTP round-trip time. Packet loss is unavailable without a supported packet-loss protocol. Hardware-specific WiFi information, WebRTC media testing, public production nodes and real-device release validation require additional infrastructure or native integration. The current source release uses optional Supabase credentials for cloud history, device management and sharing. Desktop and mobile packaging require platform toolchains.

The original repository code uses Apache 2.0. Bundled and optional dependencies retain their own licenses. The optional Qt/PySide6 desktop packages have separate distribution requirements. Review them before redistributing desktop installers.
