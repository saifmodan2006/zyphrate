FROM golang:1.26.11-alpine AS speed
WORKDIR /src
COPY services/speed-engine/go.mod services/speed-engine/*.go ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /speed-engine .

FROM node:24-bookworm-slim AS web
WORKDIR /repo
RUN npm install --global pnpm@10.30.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/speedtest-sdk/package.json packages/speedtest-sdk/
RUN pnpm install --filter @zyphrate/web... --frozen-lockfile
COPY apps/web apps/web
COPY packages/speedtest-sdk packages/speedtest-sdk
ARG SUPABASE_URL
ARG SUPABASE_PUBLISHABLE_KEY
ARG RENDER_EXTERNAL_URL
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_HOSTED_PREVIEW=1
RUN NEXT_PUBLIC_SUPABASE_URL="${SUPABASE_URL}" NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="${SUPABASE_PUBLISHABLE_KEY}" NEXT_PUBLIC_SITE_URL="${RENDER_EXTERNAL_URL}" pnpm --filter @zyphrate/web build

FROM caddy:2-alpine AS gateway
FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /bin/uv
WORKDIR /app
COPY services/intelligence-api/pyproject.toml services/intelligence-api/uv.lock ./
RUN uv sync --frozen --no-dev && useradd --create-home zyphrate
COPY services/intelligence-api/app ./app
COPY --from=web /usr/local/bin/node /usr/local/bin/node
COPY --from=web --chown=zyphrate:zyphrate /repo/apps/web/.next/standalone /web/
COPY --from=web --chown=zyphrate:zyphrate /repo/apps/web/.next/static /web/apps/web/.next/static
COPY --from=web --chown=zyphrate:zyphrate /repo/apps/web/public /web/apps/web/public
COPY --from=speed /speed-engine /usr/local/bin/speed-engine
COPY --from=gateway /usr/bin/caddy /usr/local/bin/caddy
COPY infrastructure/render/Caddyfile /etc/caddy/Caddyfile
COPY infrastructure/render/supabase-root.crt /etc/ssl/certs/zyphrate-supabase.pem
COPY infrastructure/render/start.sh /usr/local/bin/start-zyphrate
RUN chmod +x /usr/local/bin/start-zyphrate
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
USER zyphrate
EXPOSE 10000
ENTRYPOINT ["/usr/local/bin/start-zyphrate"]
