<p align="center">
  <img src="assets/branding/logo-symbol.svg" width="76" height="76" alt="Zyphrate logo">
</p>

<h1 align="center">Zyphrate</h1>

<p align="center">Internet speed testing, connection diagnostics, and performance history.</p>

<p align="center">
  <a href="https://zyphrate-saif.onrender.com/"><strong>Live demo</strong></a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#downloads">Downloads</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#documentation">Documentation</a>
</p>

Zyphrate measures download speed, upload speed, and HTTP latency between your device and a selected test node. Run a guest test, compare results over time, or investigate slowdowns and latency spikes with Connection Detective.

## Screenshots

**Landing page** · The black interface introduces the tools before you open the test.

![Zyphrate landing page with a black background, lime accents, and a labeled example download chart](docs/screenshots/landing.png)

**Speed test** · A completed guest test against the Singapore preview node.

![Zyphrate speed-test workspace showing download, upload, idle latency, jitter, and a link to the full result](docs/screenshots/speed-test.png)

## What you can do

- **Measure your connection.** Check download, upload, idle and loaded HTTP latency, and jitter. Choose a test profile to control data usage.
- **Investigate slowdowns.** Use Connection Detective to see possible causes and suggested checks based on a saved result.
- **Compare results.** Save guest tests in your browser and chart performance over time. Optional Supabase sign-in lets you sync selected tests to your account.
- **Watch a connection over time.** Run the lightweight desktop agent on a computer or always-on device you manage.

The [live demo](https://zyphrate-saif.onrender.com/) runs in Singapore and uses the Data Saver profile. It may take a moment to wake up after inactivity.

## Downloads

The [Zyphrate v0.1.0 release](https://github.com/saifmodan2006/zyphrate/releases/tag/v0.1.0) includes prebuilt Docker images for Linux x86-64 (`linux/amd64`). Use Docker in Linux-container mode with the Compose plugin. For a native ARM build, follow the [source quick start](#quick-start).

### Pull from GitHub Container Registry

If another Zyphrate stack is running, stop it first to free ports 3000, 8000, and 8080.

1. Save [`docker-compose.ghcr.yml`](https://raw.githubusercontent.com/saifmodan2006/zyphrate/main/docker-compose.ghcr.yml) in a new folder.
2. Create a plain-text `.env` file in the same folder. Replace the example value with a strong, URL-safe password.

   ```dotenv
   POSTGRES_PASSWORD=replace-with-a-strong-url-safe-password
   ```

3. Open a terminal in that folder. The Compose file pulls the public Zyphrate images from GHCR and PostgreSQL from Docker Hub.

   ```sh
   docker compose -f docker-compose.ghcr.yml pull
   docker compose -f docker-compose.ghcr.yml up -d --wait
   docker compose -f docker-compose.ghcr.yml ps -a
   ```

4. When `migrate` shows `Exited (0)`, open [Zyphrate on localhost](http://localhost:3000/) and choose **Start speed test**.

To include the optional local monitoring node, run:

```sh
docker compose -f docker-compose.ghcr.yml --profile node pull
docker compose -f docker-compose.ghcr.yml --profile node up -d --wait
```

Run `docker compose -f docker-compose.ghcr.yml --profile node down` to stop the stack and keep its data.

### Download the Docker archives

To load the release archives manually, use Docker's [containerd image store](https://docs.docker.com/engine/storage/containerd/).

| Download | Use |
| --- | --- |
| [Compose file](https://github.com/saifmodan2006/zyphrate/releases/download/v0.1.0/compose.v0.1.0.yml) | Start the stack using the prebuilt images |
| [Web image](https://github.com/saifmodan2006/zyphrate/releases/download/v0.1.0/zyphrate-web-v0.1.0-linux-amd64.tar) | Landing page and speed-test workspace |
| [Speed engine image](https://github.com/saifmodan2006/zyphrate/releases/download/v0.1.0/zyphrate-speed-v0.1.0-linux-amd64.tar) | Download, upload, and latency measurements |
| [Intelligence image](https://github.com/saifmodan2006/zyphrate/releases/download/v0.1.0/zyphrate-intelligence-v0.1.0-linux-amd64.tar) | Diagnostics API and database migrations |
| [Monitoring node image](https://github.com/saifmodan2006/zyphrate/releases/download/v0.1.0/zyphrate-node-v0.1.0-linux-amd64.tar) | Optional local connection monitor |
| [SHA-256 checksums](https://github.com/saifmodan2006/zyphrate/releases/download/v0.1.0/SHA256SUMS) | Verify the downloaded files |

#### Load and run the archives

1. Save the Compose file and the web, speed engine, and intelligence archives in one folder. Open a terminal in that folder and load the images.

   ```sh
   docker image load -i zyphrate-web-v0.1.0-linux-amd64.tar
   docker image load -i zyphrate-speed-v0.1.0-linux-amd64.tar
   docker image load -i zyphrate-intelligence-v0.1.0-linux-amd64.tar
   ```

2. Create a plain-text `.env` file in the same folder. Add the following line and replace the example value with a strong, URL-safe password.

   ```dotenv
   POSTGRES_PASSWORD=replace-with-a-strong-url-safe-password
   ```

3. Start the stack. Docker pulls the PostgreSQL base image on first use if needed.

   ```sh
   docker compose -f compose.v0.1.0.yml up -d --no-build --wait
   docker compose -f compose.v0.1.0.yml ps -a
   ```

4. When `migrate` shows `Exited (0)`, open [Zyphrate on localhost](http://localhost:3000/) and choose **Start speed test**. The bundled node measures the connection to your local instance.

To start the optional monitor, load the monitoring node archive and enable its Compose profile.

```sh
docker image load -i zyphrate-node-v0.1.0-linux-amd64.tar
docker compose -f compose.v0.1.0.yml --profile node up -d --no-build --wait
```

Run `docker compose -f compose.v0.1.0.yml --profile node down` to stop the stack and keep your data. For Supabase accounts or a different measurement origin, see the [self-hosting guide](docs/self-hosting.md).

## Quick start

To build from source, install Git and [Docker with the Compose plugin](https://docs.docker.com/compose/install/). Docker Desktop includes Compose on Windows and macOS. Start Docker before running the commands.

1. Clone the repository.

   ```sh
   git clone https://github.com/saifmodan2006/zyphrate.git
   cd zyphrate
   ```

2. Copy the example configuration. On macOS or Linux, run:

   ```sh
   cp .env.example .env
   ```

   In Windows PowerShell, run:

   ```powershell
   Copy-Item .env.example .env
   ```

   Open `.env` and replace `POSTGRES_PASSWORD` with a strong local password using URL-safe characters. Leave the Supabase fields blank for guest testing.

3. Build and start the stack.

   ```sh
   docker compose up -d --build --wait
   docker compose ps -a
   ```

   The `migrate` service should show `Exited (0)` after applying the database migrations.

4. Open [Zyphrate on localhost](http://localhost:3000/) and choose **Start speed test**.

| Service | Local address |
| --- | --- |
| Web app | [localhost:3000](http://localhost:3000/) |
| Measurement node | [localhost:8080/ready](http://localhost:8080/ready) |
| Intelligence API | [localhost:8000/docs](http://localhost:8000/docs) · [Readiness check](http://localhost:8000/ready) |

The default node measures the path to your local instance. To test through your internet connection, configure a remote node you operate or have permission to use. The [self-hosting guide](docs/self-hosting.md) covers the server registry, Supabase accounts, and deployment settings.

Run `docker compose logs web speed intelligence migrate` to diagnose startup failures. Run `docker compose down` to stop the stack. Compose keeps the local database volume.

## Development

Use Node.js 24 and pnpm 10.30.3 for web development. If the full Compose stack is already running, stop its web container with `docker compose stop web` to free port 3000. Start the backend and run the frontend in watch mode.

```sh
docker compose up -d --build --wait postgres migrate intelligence speed
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` from the repository root. For browser tests, start the full Compose stack on port 3000, then run:

```sh
pnpm --filter @zyphrate/web exec playwright install chromium
pnpm --filter @zyphrate/web e2e
```

The browser suite exercises the Go measurement node and FastAPI service. For direct service development, use Go 1.26.11 and Python 3.12 with uv. The [contributing guide](CONTRIBUTING.md) includes the service-level checks.

## Repository layout

| Path | Role |
| --- | --- |
| [`apps/web`](apps/web) | Next.js landing page, speed test, local history, charts, and account workspace |
| [`packages/speedtest-sdk`](packages/speedtest-sdk) | Shared TypeScript measurement logic and streamed transfers |
| [`services/speed-engine`](services/speed-engine) | Go measurement sessions, download, upload, and latency endpoints |
| [`services/intelligence-api`](services/intelligence-api) | FastAPI diagnostics, analysis, reporting, and cloud storage |
| [`apps/desktop-agent`](apps/desktop-agent) | Python CLI, desktop app, and headless monitoring node |
| [`apps/mobile`](apps/mobile) | Expo and React Native client |
| [`research`](research) | Reproducible experiments with public latency measurements |

## Documentation

- [Measurement methods and limitations](docs/measurement.md)
- [Self-hosting and optional accounts](docs/self-hosting.md)
- [Public demo deployment](docs/public-preview.md)
- [Measurement REST API](docs/speed-api.openapi.yml)
- [Research and evaluation](docs/research.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Dependency licenses](docs/dependency-licenses.md)

The browser measures HTTP round-trip latency to the selected node. Browser packet loss is reported as unavailable.

## License

Zyphrate is released under the [Apache License 2.0](LICENSE). Bundled and optional dependencies retain their own licenses, including the [Qt/PySide6 desktop dependencies](docs/dependency-licenses.md).
