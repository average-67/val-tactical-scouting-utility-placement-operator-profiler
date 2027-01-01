FROM python:3.14-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_FROZEN=1 UV_LINK_MODE=copy UV_NO_DEV=1 UV_PYTHON_DOWNLOADS=never \
    PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1

COPY pyproject.toml uv.lock .python-version ./
COPY backend/pyproject.toml backend/
COPY database/pyproject.toml database/
COPY grid_loader/pyproject.toml grid_loader/
RUN uv sync --package grid-loader --no-install-workspace
COPY database database
COPY grid_loader/src grid_loader/src
RUN uv sync --package grid-loader

USER nobody
CMD ["grid-loader", "nightly"]
