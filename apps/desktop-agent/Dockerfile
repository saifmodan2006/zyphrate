FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
COPY src ./src
RUN uv sync --frozen --no-dev && useradd --create-home zyphrate && mkdir /home/zyphrate/data && chown zyphrate /home/zyphrate/data
USER zyphrate
ENV PATH="/app/.venv/bin:$PATH"
CMD ["zyphrate","--help"]
