# Contributing to Zyphrate

Open an issue describing the connection behavior, supported platform and reproduction conditions. Remove IP addresses, account information and device credentials from captures. When proposing changes to measurement, include the payload budget, server path, confidence conditions and evidence from a real endpoint.

Run pnpm lint, pnpm typecheck and pnpm test, then run the Go and Python suites from their package directories. Run the Playwright suite against a running Compose stack. Network integration checks must exchange bytes with the real Go service. Clearly label simulated data in unit tests.

## Publishing a release

Update [CHANGELOG.md](CHANGELOG.md) and verify the release commit before pushing a version tag such as `v1.2.3` or `v1.2.3-rc.1`. The tag workflow builds all four Linux x86-64 images, publishes the same builds to GHCR, and attaches a Compose file referencing that tag to the GitHub release. It creates the release if needed and preserves the notes of an existing release. The OCI archives are retained in the workflow run.

Run **Build and publish release images** manually for a build-only check. It generates and validates a Compose file and builds the archives without publishing to GHCR or creating a GitHub release. Retry failed jobs in the original tag run if publication needs another attempt.

For a hosted web image, supply the deployment's site, measurement, and API origins at build time.
