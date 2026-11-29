# Self-hosting Zyphrate

## Services and data

Default Compose ports bind to loopback. PostgreSQL stays on the Compose network. The one-shot migration runs before FastAPI starts. Browser test traffic connects directly to the configured measurement node. The Next.js Docker image uses standalone output.

Set `WEB_ORIGINS` to the exact browser origins, including non-default ports. Specify measurement nodes as a JSON array of objects with unique `id`, display `label`, and origin `url`. A production browser served over HTTPS needs HTTPS API and measurement origins. Build the web image again after changing public variables because Next.js embeds them during compilation.

| Variable | Purpose |
| --- | --- |
| `POSTGRES_PASSWORD` | Password used by the bundled PostgreSQL and default database URI |
| `DATABASE_URL` | Optional SQLAlchemy URL for an external PostgreSQL instance, using the psycopg driver |
| `NEXT_PUBLIC_SITE_URL` | Canonical web origin used for links and sitemaps |
| `NEXT_PUBLIC_MEASUREMENT_SERVERS` | List of authorized measurement origins |
| `NEXT_PUBLIC_API_URL` | Browser-facing intelligence API origin |
| `WEB_ORIGINS` | Comma-separated browser origin allowlist for the Go and Python APIs |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Optional account integration. The publishable key is designed for browser use |
| `DNS_RESOLVERS` | Up to four operator-configured resolver IP addresses or HTTPS DNS endpoints. Defaults to two public DoH resolvers |
| `SERVER_NAME`, `SERVER_REGION` | Measurement node display values |
| `ZYPHRATE_NODE_TOKEN` | Scoped device credential used by the optional node profile |

Use the bundled database for local development. For Supabase PostgreSQL, back up the database, run Alembic with a migration credential, then apply `supabase/migrations/202611290001_results_policies.sql`. Configure the Supabase Auth site URL and confirmation redirect to the app’s `/login` route. Set the API’s account variables and rebuild the web container. Browser authentication is explicit, and the API verifies account tokens against Supabase Auth. Test with two real users before using a hosted database. If using only local PostgreSQL with an external Auth project, the API’s owner filters enforce ownership and PostgreSQL should remain private.

Rollback a migration with `uv run alembic downgrade <revision>` from the intelligence service after backing up the affected tables. A downgrade can delete data. Export before rollback.

Cloud history is retained until removed by a user or operator. Device samples can be deleted by revoking the node and should have an operator-set retention job in long-running deployments. Public report links expire after seven days and can be revoked from Reports. Expired shares are purged opportunistically when another link is created. Browser measurements can be deleted from Settings.

## Production configuration

Serve the web, API and measurement services on separate HTTPS origins. Adapt [the Caddy example](../infrastructure/Caddyfile.example), then configure the matching browser origin on the API and Go node. Keep test endpoints out of CDN caching and transformation. Use a provider with adequate sustained egress and test-node proximity. Database, metrics and administrative services should stay behind private network controls.

The example proxy causes sessions to share the proxy’s source address. For high-volume use, deploy the measurement node behind a source-preserving ingress or serve TLS directly through trusted infrastructure, with audited source binding and explicit test coverage. Separate limits for connection concurrency, API traffic and total outbound usage should be enforced at the edge. Restrict request logging on report-share paths because the read token authorizes access. The example leaves proxy access logging disabled.

The measurement API caps a session at 256 MiB, holds 24 concurrent transfer slots, admits up to 2 GiB per minute in requested payload budgets, and admits up to 768 MiB per minute per source address. Those are admission ceilings. Real costs include protocol overhead, retries outside the API and provider billing rules. At maximum sustained payload admission, 2 GiB/minute is about 2.8 TiB/day before overhead. Scale by adding tested regional nodes and setting top-level bandwidth budgets suitable for each provider.

`docker compose --profile observability up -d prometheus` enables local collection of Go transfer counters and active sessions. Wire alerts and dashboards to your operations environment. This example does not include distributed tracing or a managed alerting service.

## Desktop, CLI and node

From the repository root with Python 3.12 and uv:

```sh
uv run --project apps/desktop-agent zyphrate --help
uv run --project apps/desktop-agent zyphrate speed --server http://localhost:8080 --budget 8 --json
uv run --project apps/desktop-agent zyphrate monitor --server http://localhost:8080 --interval 60
uv run --project apps/desktop-agent --extra gui zyphrate-agent
```

For a device on a separate network, use an authorized HTTPS measurement origin. To opt in to cloud monitoring, register a device under Devices in the web workspace and set `ZYPHRATE_NODE_TOKEN`. Run the CLI monitor with `--api https://your-api-origin`. The desktop agent saves SQLite data in the user home directory by default and prunes rows older than 30 days during writes. Keep credentials in a system-managed secret store. Probes queued with one credential and API origin are bound to that configuration.

On a 64-bit Raspberry Pi or a Linux Docker host, follow the same credential setup and start `docker compose --profile node up -d node` on a host running the full local stack. The Compose node profile explicitly uses HTTP only within its trusted private network. For a remote stack, run the node image with your HTTPS URLs and mount a directory at `/home/zyphrate/data`. The node measures HTTP availability. Platform-specific packet capture and arbitrary remote commands are outside this service.

## Mobile

After `pnpm install --frozen-lockfile`, use the official Android SDK or Xcode and run `pnpm --filter @zyphrate/mobile android` or `pnpm --filter @zyphrate/mobile ios`. Use `pnpm --filter @zyphrate/mobile start` for the development client. Configure a test origin in Settings or set `EXPO_PUBLIC_MEASUREMENT_ORIGIN` for development. Metro bundles the shared speed SDK and expo/fetch supplies streamed reads. Native network-state APIs expose the connection type where available. Device WiFi sampling and store-signed releases need follow-up validation.

## Release procedure

Review dependencies, read the bench results, run CI and test the intended client platforms. Update the changelog before tagging a verified version. GitHub Actions builds OCI archives on tags and manual triggers.

Configure protected staging and production GitHub environments and add an HTTPS `DEPLOY_HOOK_URL` secret to each environment that can roll out the specified release. The separate manual deployment request sends a JSON `release_tag` to that hook. The hosting operator chooses the registry and verifies the actual version and public endpoints after rollout.
