FROM python:3.13-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.13.8 /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_CACHE_DIR=/root/.cache/uv \
    UV_HTTP_TIMEOUT=120 \
    UV_HTTP_RETRIES=5 \
    UV_PROJECT_ENVIRONMENT=/app/services/api/.venv \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app/services/api
COPY services/api/pyproject.toml services/api/uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-install-project

COPY --chown=10001:10001 services/api/app ./app
COPY apps/web/src/features/site/product-categories.json /app/apps/web/src/features/site/product-categories.json
RUN mkdir -p /app/data/uploads \
    && useradd --system --uid 10001 --create-home yunji \
    && chown -R yunji:yunji /app

ENV PATH="/app/services/api/.venv/bin:$PATH"
USER yunji
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
