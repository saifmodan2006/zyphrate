# Contributing to Zyphrate

Open an issue describing the connection behavior, supported platform and reproduction conditions. Remove IP addresses, account information and device credentials from captures. When proposing changes to measurement, include the payload budget, server path, confidence conditions and evidence from a real endpoint.

Run pnpm lint, pnpm typecheck and pnpm test, then run the Go and Python suites from their package directories. Run the Playwright suite against a running Compose stack. Network integration checks must exchange bytes with the real Go service. Clearly label simulated data in unit tests.

Use a reviewed change to update CHANGELOG.md before tagging a verified release. The tag workflow builds OCI archives and the deployment operator supplies the site, measurement and API origins before building a hosted web image.
