FROM ghcr.io/astral-sh/uv:0.11.25 AS uv

FROM python:3.12-slim AS build
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/.venv
WORKDIR /app
COPY libraries/petportal-service /libraries/petportal-service
COPY documents/pyproject.toml documents/uv.lock ./
RUN uv sync --frozen --no-dev --no-editable --no-install-project
COPY documents/src ./src
RUN uv sync --frozen --no-dev --no-editable

FROM python:3.12-slim AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz0b libharfbuzz-subset0 fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 documents \
    && useradd --system --uid 10001 --gid documents --no-create-home --shell /usr/sbin/nologin documents
COPY --from=build /app/.venv /app/.venv
ADD --checksum=sha256:d9afb1e057104e6cc8616d174f0f6a8b8b0389c839eea7d5efa4bdf1a77efd27 --chmod=644 \
    https://huggingface.co/onnx-community/nsfw_image_detection-ONNX/resolve/1ceb3c7fe1e9f3f2507e6df577437f23a9149fd5/onnx/model_quantized.onnx \
    /opt/models/explicit.onnx
RUN chmod 755 /opt/models && chmod 644 /opt/models/explicit.onnx
ENV PATH=/app/.venv/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    XDG_CACHE_HOME=/tmp/.cache \
    EXPLICIT_MODEL_PATH=/opt/models/explicit.onnx \
    PORT=8000
WORKDIR /app
USER documents
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD ["python", "-c", "import os, sys, urllib.request; sys.exit(0 if urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"PORT\"]}/health', timeout=4).status == 200 else 1)"]
CMD ["sh", "-c", "exec uvicorn documents.main:create_app --factory --host 0.0.0.0 --port \"$PORT\""]
