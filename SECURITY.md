# Security

Report a vulnerability privately to the repository operator. Include affected versions and steps to diagnose the issue. Remove access tokens, device credentials, public IP addresses and personal measurement history from shared attachments.

## Threat model

| Risk | Implemented control | Remaining exposure |
| --- | --- | --- |
| Anonymous bandwidth use | Session issuance quotas, 90-second hashed tokens bound to a source address, byte reservations, request limits and bounded active transfers | Deploy edge connection limits and monitor aggregate egress. Shared NAT and proxy IPs share application limits. |
| Unbounded upload or disclosure | Payloads streamed to discard with exact length checks and deadline enforcement | Keep proxy body and connection limits aligned. Proxy infrastructure can observe traffic depending on TLS termination. |
| Access to other users’ data | Supabase identity validation, owner-filtered ORM queries and Supabase RLS policy for Data API access | Verify in the configured Auth project with real accounts. Restrict database credentials to the application and migration processes. |
| Stolen device credential | Credentials stored as SHA-256 hashes and scoped to monitoring ingestion. Revocation removes the associated rows. | Device credential holders can submit measurements until access is revoked. Keep credentials in an OS-protected secret store. |
| Server-side URL misuse | WebLens targets the configured node registry from the browser. DNS is limited to operator-configured resolvers and public names. | Limit egress independently on shared infrastructure. DNS queries can expose queried public names to the resolver. |
| Exposure of sensitive telemetry | Guest results remain local, analytics actions are explicit, server ignores uploaded test payload content | Host logs and operational retention depend on deployment. CLI interface output can include local IP data when requested. |
| Core API flooding | Per-process request quotas, bounded request bodies and concurrency caps | Add per-IP edge limits and timeouts before exposing an instance. Local quotas are independent per replica. |

Protect /metrics with internal network policy. Use TLS for each public origin. Monitor application health and review dependency advisories as part of releases. Offline browser reports do not transmit test payloads. Email providers, webhook delivery and account deletion automation are pending.
