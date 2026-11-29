# Public preview

[Open Zyphrate](https://zyphrate-saif.onrender.com/)

Render runs one container with Caddy, the Next.js standalone server, the Go measurement engine, and FastAPI. The gateway sends measurement traffic to Go under /measure and API requests to FastAPI under /api. The Next.js process serves the interface. Supabase provides authentication and PostgreSQL.

Apply the database migrations and Supabase policies before deploying. The API connects using a dedicated login with CRUD grants and role-specific row policies on the four application tables. Keep migration and Supabase admin credentials outside the hosting environment. Render needs DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. The last two are public client configuration. The Dockerfile passes only public configuration into the web build.

Configure the session pooler with `sslmode=verify-full&sslrootcert=/etc/ssl/certs/zyphrate-supabase.pem`. The preview image installs the public Supabase root certificate from the Database Settings download. Replace the certificate with the project's published CA when Supabase announces a rotation. [Supabase Postgres SSL](https://supabase.com/docs/guides/platform/ssl-enforcement)

The Hobby preview uses the Data Saver profile with an 8 MiB cap per test and a rolling 96 MiB admission allowance per measurement process. A restart clears that in-memory allowance. Render workspace limits still apply. Free instances can sleep between visits, so initial readiness may take longer. The shared gateway bounds the deployment cost and keeps the app accessible on one HTTPS origin.

After deployment, configure the Supabase Auth site URL and the exact /login redirect. Check /_health and /measure/ready, run a guest test, verify that the result is saved, then sign in with test users and check cloud history and data isolation.

The startup script opens the public port only after the web page, measurement node, and API/database readiness probes pass. A process that exits during startup stops the container early. If readiness times out, the startup log names the service still pending.

## Verified deployment

Render deployed commit `dc5baa8` on November 29, 2026. Its HTTPS readiness endpoint reached the live Supabase database. A browser Data Saver run completed at 30.3 Mbps download, 11.6 Mbps upload and 126.9 ms idle HTTP round-trip latency. The browser saved the result with limited confidence.

Two temporary, confirmed Supabase users exercised password sign-in and cloud history through the public API. A real measurement saved and read successfully, a repeated write left one result, a second account could not see it through either the API or direct Supabase access, and the owner could delete it. The test accounts and cloud record were removed after verification. The project has the exact deployed /login redirect allowlisted.

The preview uses custom Gmail SMTP in the Supabase Auth project. Public signup confirmation and password reset emails were delivered to a test address, and both links worked in the live app. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

[Render Docker deployments](https://render.com/docs/docker) · [Render free instance limits](https://render.com/docs/free)
