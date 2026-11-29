FROM node:24-bookworm-slim AS node
FROM python:3.12-slim-bookworm
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /repo
COPY tests/benchmarks tests/benchmarks
COPY packages/speedtest-sdk packages/speedtest-sdk
USER 1000:1000
ENTRYPOINT ["python","tests/benchmarks/relay.py"]
