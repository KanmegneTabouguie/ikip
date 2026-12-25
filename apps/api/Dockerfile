# =============================================================================
# ikip-api - production image (amd64; the Contabo box is amd64).
#
# Build context = REPO ROOT (apps/api depends on the workspace package
# packages/common), so build it from the root:
#   docker build -f apps/api/Dockerfile -t ghcr.io/kanmegnetabouguie/ikip-api:dev .
#
# Hermetic install from uv.lock (`--frozen`). `--no-editable` installs the workspace
# packages into site-packages so the runtime stage needs only the venv, not the source.
# The answer/retrieval graph needs the `embeddings` group (same one CI syncs for the
# safety suite); `telemetry`/`otel`/`cache` make prod observability + Redis work. Tune
# the set with the APP_GROUPS build-arg. Managed deps (Neon, R2, Langfuse, Azure) are
# reached over the network and configured purely by env at run time - nothing baked in.
# =============================================================================

# ---- builder: resolve + install into /app/.venv ----------------------------
FROM python:3.12-slim AS builder

# uv for fast, reproducible, lockfile-pinned installs.
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

ENV UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1 \
    UV_PYTHON_DOWNLOADS=never

WORKDIR /app

# Runtime groups to install (PEP 735 dependency-groups from the root pyproject).
ARG APP_GROUPS="--group embeddings --group telemetry --group otel --group cache"

# Workspace skeleton first - the members uv needs to resolve the graph. Only the
# packages actually installed (ikip-api + its path dep ikip-common) need their source;
# the other members just need their pyproject present for workspace resolution.
COPY pyproject.toml uv.lock ./
COPY packages/common/ packages/common/
COPY apps/api/ apps/api/
COPY services/ingestion/pyproject.toml services/ingestion/
COPY services/document-processing/pyproject.toml services/document-processing/

# Install ikip-api (+ ikip-common) and the chosen runtime groups into /app/.venv.
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-editable --package ikip-api ${APP_GROUPS}

# ---- runtime: slim image with just the venv --------------------------------
FROM python:3.12-slim AS runtime

# libpq runtime for psycopg (the [binary] wheel bundles it, but keep certs/tini-free slim sane).
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Non-root.
RUN useradd --create-home --uid 10001 ikip
WORKDIR /app

COPY --from=builder /app/.venv /app/.venv
ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8000

USER ikip
EXPOSE 8000

# Container-level liveness (compose/box). The app's /api/v1/health returns 200 only when
# healthy, 503 when a dependency is degraded.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://localhost:8000/api/v1/health',timeout=4).status==200 else 1)"

# One uvicorn worker (box RAM is scarce); --proxy-headers because Traefik terminates TLS.
CMD ["sh", "-c", "uvicorn ikip_api.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
